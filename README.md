# Overview Search Fix

A GNOME Shell 51 extension that works around several keyboard bugs in the overview search (Super → type to search). Most of them involve an input method. I tested with Korean (ibus-hangul); the upstream reports for bug 1 also mention Chinese, Japanese and dead keys.

It is a temporary workaround. Some of these bugs already have upstream fixes under review. When they land, the matching parts of this extension should no longer be needed.

## What it fixes

| # | Symptom | Upstream |
|---|---|---|
| 1 | Typing works, but arrow keys, Ctrl+A and Backspace stop working in the search entry, until you log out. One way to trigger it: type Korean `안녕`, press Escape, then open the search again. | [mutter#5335](https://gitlab.gnome.org/GNOME/mutter/-/issues/5335), fix in review: [mutter!5557](https://gitlab.gnome.org/GNOME/mutter/-/merge_requests/5557). Same symptom: [mutter#5094](https://gitlab.gnome.org/GNOME/mutter/-/issues/5094), [gnome-shell#9473](https://gitlab.gnome.org/GNOME/gnome-shell/-/issues/9473) |
| 2 | After deleting the whole search term, the first key skips the input method (Korean `안녕` becomes `dㅏㄴ녕`). | Related: [mutter!5426](https://gitlab.gnome.org/GNOME/mutter/-/merge_requests/5426) |
| 3 | Deleting the search term and typing again right away loses the first character (seen with Korean input). | [gnome-shell!3302](https://gitlab.gnome.org/GNOME/gnome-shell/-/merge_requests/3302), [gnome-shell#7592](https://gitlab.gnome.org/GNOME/gnome-shell/-/issues/7592) |
| 4 | Type `Hangul`, Ctrl+A, close the overview, open it and type `Hangul` again: the entry shows `angul`. | [mutter#5362](https://gitlab.gnome.org/GNOME/mutter/-/issues/5362) |
| 5 | With a character still in pre-edit (e.g. the last Hangul syllable), pressing Down or Tab selects a result, then the result list changes and arrow keys no longer move the selection. | Related: [gnome-shell#9564](https://gitlab.gnome.org/GNOME/gnome-shell/-/issues/9564) |

How each workaround works is described at the top of [`extension.js`](extension.js).

## Tested on

Fedora 45, GNOME Shell 51.2, Mutter 51.2, Wayland, IBus 1.5.35 with ibus-hangul. Not tested with other input methods or distributions.

## Install

```bash
git clone https://github.com/hiimseoll/gnome-overview-search-fix.git ~/.local/share/gnome-shell/extensions/overview-search-fix@hiimseoll
```

Log out and back in, then:

```bash
gnome-extensions enable overview-search-fix@hiimseoll
```

To remove it:

```bash
gnome-extensions disable overview-search-fix@hiimseoll
rm -r ~/.local/share/gnome-shell/extensions/overview-search-fix@hiimseoll
```

## Limitations

- It patches GNOME Shell internals (`SearchController.reset`, `_searchResults`, `Main.inputMethod._preeditStr`, `Main.inputMethod._currentFocus`), so it is limited to GNOME Shell 51 and may break in a point release.
- Bug 1 is not prevented. The extension clears the stuck state when the overview opens and on each key press in the overview.
- When a Down/Tab key press commits a pre-edit (bug 5), the move to the results happens about 350 ms later, after the search updates.

## 한국어

GNOME 51의 검색(Super 키)에서 발생하는 키보드 입력 문제를 임시로 해결하는 확장입니다. 대부분 한글 입력과 관련된 문제입니다.

| # | 재현 방법 | 증상 |
|---|---|---|
| 1 | `안녕` 입력 → Esc로 검색 화면 닫기 → 다시 열고 검색어 입력 → 방향키, Ctrl+A, Backspace 입력 | 결과 선택 이동, 전체 선택, 글자 삭제가 모두 동작하지 않음. 글자 입력은 정상이며, 로그아웃 전까지 지속됨 |
| 2 | `안녕` 입력 → Backspace로 모두 삭제 → `안녕` 다시 입력 | `dㅏㄴ녕`으로 입력됨 |
| 3 | `hello` 입력 → 한/영 전환 → Backspace로 빠르게 모두 삭제 → 곧바로 `안녕` 입력 | `ㅏㄴ녕`으로 입력됨 (첫 `ㅇ` 누락) |
| 4 | `Hangul` 입력 → Ctrl+A → Esc로 검색 화면 닫기 → 다시 열고 `Hangul` 입력 | `angul`로 입력됨 (첫 `H` 누락) |
| 5 | `안녕` 입력 → 아래 방향키 입력 | 첫 결과가 잠시 선택된 뒤 결과 목록이 갱신되고, 이후 방향키로 선택이 이동하지 않음 |

GNOME에서 수정되면 이 확장은 필요하지 않습니다.

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
