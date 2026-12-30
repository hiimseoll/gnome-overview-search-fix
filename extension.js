// SPDX-License-Identifier: GPL-2.0-or-later
//
// Overview Search Fix: workarounds for GNOME Shell 51 overview search bugs.
// See README.md for the symptoms and the upstream reports.
//
// 1. Stuck key focus (mutter#5335). The search ClutterText can keep
//    has_key_focus = TRUE while the stage focus is elsewhere. GNOME 51's input
//    interceptor then calls clutter_actor_grab_key_focus(), which returns early,
//    so arrow keys, Ctrl+A and Backspace never reach the entry.
//    Fix: when the overview opens and on key presses in the overview, detect the
//    mismatch and do a focus round-trip to clear the flag.
// 2. First key after clearing the entry skips the input method.
//    Fix: while the overview stays open, an empty search entry that loses focus
//    (not by Escape) takes it back.
// 3. SearchController.vfunc_unmap() calls reset() when the results fade out,
//    dropping focus while the user is already typing again (gnome-shell!3302).
//    Fix: skip that reset() while the empty entry has focus and the overview stays open.
// 4. After Ctrl+A and a reset, ClutterText keeps cursor 0 / selection bound -1
//    on the empty entry, and the next first character is lost.
//    Fix: set cursor and selection bound to -1 on an empty entry after reset() and on open.
// 5. Down/Tab while a character is in pre-edit: the commit changes the terms,
//    the result list is rebuilt and keyboard navigation stops (gnome-shell#9564).
//    Fix: commit the pre-edit first, then navigate after the results update.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

function isEscapePress() {
    const ev = Clutter.get_current_event();
    return ev?.type() === Clutter.EventType.KEY_PRESS &&
        ev.get_key_symbol() === Clutter.KEY_Escape;
}

export default class OverviewSearchFix extends Extension {
    enable() {
        const sc = Main.overview.searchController;
        const origReset = sc.reset;
        sc.reset = (...args) => {
            if (!isEscapePress() && !sc.visible &&
                Main.overview.visible && Main.overview.visibleTarget &&
                this._text?.has_key_focus() && this._text.text === '')
                return undefined;
            const ret = origReset.apply(sc, args);
            this._normalizeSelection();
            return ret;
        };
        this._sc = sc;

        this._text = Main.overview.searchEntry.clutter_text;
        this._showingId = Main.overview.connect('showing', () => {
            this._repair('showing');
            this._normalizeSelection();
        });
        this._kc = new Clutter.KeyController();
        this._kc.connect('key-press', () => {
            if (!Main.overview.visible)
                return Clutter.EVENT_PROPAGATE;
            this._repair('key-press');
            return this._maybeCommitBeforeNavigate();
        });
        global.stage.add_action_full('overview-search-fix', Clutter.EventPhase.CAPTURE, this._kc);
        this._prevFocus = global.stage.get_key_focus();
        this._kfId = global.stage.connect('notify::key-focus', () => this._onKeyFocusChanged());
        this._repair('enable');
    }

    _maybeCommitBeforeNavigate() {
        const text = this._text;
        if (!text.has_key_focus() || !Main.inputMethod.hasPreedit())
            return Clutter.EVENT_PROPAGATE;
        const ev = Clutter.get_current_event();
        if (ev?.type() !== Clutter.EventType.KEY_PRESS)
            return Clutter.EVENT_PROPAGATE;
        const dirs = {
            [Clutter.KEY_Down]: St.DirectionType.DOWN,
            [Clutter.KEY_Tab]: St.DirectionType.TAB_FORWARD,
            [Clutter.KEY_ISO_Left_Tab]: St.DirectionType.TAB_BACKWARD,
            [Clutter.KEY_Right]: St.DirectionType.RIGHT,
        };
        const dir = dirs[ev.get_key_symbol()];
        if (dir === undefined)
            return Clutter.EVENT_PROPAGATE;
        if (dir === St.DirectionType.RIGHT && text.cursor_position !== -1)
            return Clutter.EVENT_PROPAGATE;

        // Commit the pre-edit. ClutterInputFocus.reset() commits it when the
        // pre-edit mode is COMMIT; the input method's own reset alone discards it
        // with ibus-hangul. If nothing was committed, insert it ourselves.
        // Navigate after the results update (150 ms search delay + search).
        const preedit = Main.inputMethod._preeditStr;
        const before = text.text;
        const focus = Main.inputMethod._currentFocus;
        if (focus?.is_focused())
            focus.reset();
        if (preedit && text.text === before)
            text.insert_text(preedit, -1);
        if (this._navTimeoutId)
            GLib.source_remove(this._navTimeoutId);
        this._navTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 350, () => {
            this._navTimeoutId = 0;
            if (Main.overview.visible && this._sc?.searchActive && this._text?.has_key_focus())
                this._sc._searchResults.navigateFocus(dir);
            return GLib.SOURCE_REMOVE;
        });
        return Clutter.EVENT_STOP;
    }

    _normalizeSelection() {
        const text = this._text;
        if (!text || text.text !== '')
            return;
        text.set_cursor_position(-1);
        text.set_selection_bound(-1);
    }

    _onKeyFocusChanged() {
        const focus = global.stage.get_key_focus();
        const prev = this._prevFocus;
        this._prevFocus = focus;
        if (this._repairing || prev !== this._text || focus === this._text || isEscapePress())
            return;
        if (!Main.overview.visible || !Main.overview.visibleTarget)
            return;
        if (this._text.text === '' && this._text.mapped)
            this._text.grab_key_focus();
    }

    _repair(why) {
        const text = this._text;
        const focus = global.stage.get_key_focus();
        if (!text.has_key_focus() || focus === text)
            return;
        console.debug(`[overview-search-fix] stale has_key_focus on search text (${why}); repairing`);
        this._repairing = true;
        global.stage.set_key_focus(text);
        global.stage.set_key_focus(focus);
        this._repairing = false;
    }

    disable() {
        if (!this._sc)
            return;
        if (this._navTimeoutId) {
            GLib.source_remove(this._navTimeoutId);
            this._navTimeoutId = 0;
        }
        delete this._sc.reset;
        this._sc = null;
        global.stage.disconnect(this._kfId);
        global.stage.remove_action(this._kc);
        this._kc = null;
        Main.overview.disconnect(this._showingId);
        this._text = null;
        this._prevFocus = null;
    }
}
