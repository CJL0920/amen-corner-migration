---
name: sidekick-context
description: Telling Sidekick what the user is looking at — setting visible entities and text selection so Sidekick has context when the user asks a question about your app's content.
---

# Sidekick Context

When a user opens the Sidekick panel, Sidekick can see what's currently visible in your app via the `usr.context` payload in history state.

## Two ways to set context

**During navigation** — include `usr.context` in `pushState`/`replaceState` so context updates atomically with the route:

```tsx
window.history.pushState(
  { usr: { context: { entities: [{ id: doc.id, type: "document", name: doc.title }] } } },
  "",
  newUrl,
);
```

**For non-navigation changes** (text selection, focus changes, etc.) — use `updateContext()` from the SDK, which sends context directly without touching history:

```tsx
import { updateContext } from "@dev-agents/sdk-client";

updateContext({ entities: [{ id: doc.id, type: "document", name: doc.title }] });
```

Clear context when the user navigates away from a content view:

```tsx
updateContext({});
```

## Entities

Each entity has `id`, `type`, and `name`. Set them when the user opens or focuses something significant — Sidekick will pass `id` back when calling your exported functions.

## Text Selection and Cursor Position

- **Selected text**: `{ text, offset }` — `offset` is the character offset to the start of selection (optional but enables precise edits)
- **Insertion point** (focused input, no selection): `{ text: "", offset }` — lets Sidekick insert at the cursor
- **No selection, no focused input**: omit `textSelection`

```tsx
useEffect(() => {
  const handleSelection = () => {
    const text = window.getSelection()?.toString() ?? "";
    const active = document.activeElement;
    const cursorOffset =
      !text && (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement)
        ? (active.selectionStart ?? undefined)
        : undefined;

    // For contenteditable: use Range API to compute offset
    // const pre = range.cloneRange(); pre.selectNodeContents(el); pre.setEnd(range.startContainer, range.startOffset);
    // const offset = pre.toString().length;

    const textSelection =
      text ? { text, offset: cursorOffset }
      : cursorOffset != null ? { text: "", offset: cursorOffset }
      : undefined;

    updateContext({
      entities: [{ id: doc.id, type: "document", name: doc.title }],
      textSelection,
    });
  };

  document.addEventListener("selectionchange", handleSelection);
  return () => document.removeEventListener("selectionchange", handleSelection);
}, [doc.id, doc.title]);
```
