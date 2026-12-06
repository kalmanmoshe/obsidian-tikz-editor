# TikZ Editor

TikZ Editor is a **visual TikZ editor for Obsidian**. Draw arrows and paths, drag nodes into place, and resize shapes directly on the canvas. Your edits update the TikZ source. You can also change a coordinate or tweak a style in the source editor and see the canvas update as you type.

You can use it with diagrams you already have in your notes, or make a new diagram and keep it in its own file. The canvas runs locally in Obsidian Desktop and only renders the TikZ and TeX features it supports.

![TikZ Editor showing a complex-plane contour around two poles, with its LaTeX source below the canvas](images/canvas-and-source.png)

## Install

TikZ Editor requires **Obsidian Desktop 1.7.2 or later**.

### From Community plugins

Once TikZ Editor is listed, open **Settings → Community plugins → Browse**, search for **TikZ Editor**, then select **Install** and **Enable**.

### From GitHub

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest GitHub release](https://github.com/kalmanmoshe/obsidian-tikz-editor/releases/latest).
2. Place all three files in `<vault>/.obsidian/plugins/tikz-editor/`. If your vault uses a custom configuration folder, use it in place of `.obsidian`.
3. Reload Obsidian and enable **TikZ Editor** under **Settings → Community plugins**.

## Features

### Draw on the canvas

You can add nodes, arrows, rectangles, and circles from the toolbar, then move them around with **Select**. Use **Line / path** to draw your own paths or **Free hand** to sketch something. If you want to change a specific object, select it and open **Inspector**. You can open **Edit source** at any point to see the TikZ code.

### Edit a diagram you already have in a note

If you already use `tikz` code blocks, open your note in editing view, right-click inside a block, and choose **Edit TikZ code block**. The diagram opens right in the note pane. You can keep editors open in separate tabs or split panes, with one code block per note pane.

When you’re done, choose **Confirm** or press **Ctrl+S** (**Cmd+S** on macOS) to save the changes to the note. **Cancel** discards the edits you made in that session.

To try it out, copy the LaTeX below into a `tikz` code block in any note, then open the editor and move one of the states on the canvas.

![A TikZ automaton with three states, curved transitions, and dashed self-loops open for editing in an Obsidian note](images/edit-in-note.png)
````md
```latex
\begin{tikzpicture}[>=stealth, thick]
  % Blue transitions read 1; dashed loops read 0.
  \node[circle, draw=teal, fill=teal!15, minimum size=1.18cm]
    (q0) at (0,0) {$q_0$};
  \node[circle, draw=blue, fill=blue!12, minimum size=1.18cm]
    (q1) at (3.3,0) {$q_1$};
  \node[circle, draw=violet, fill=violet!16, minimum size=1.18cm]
    (q2) at (6.6,0) {$q_2$};
  \draw[teal] (q0.center) circle[radius=.51cm];

  \draw[->, teal] (-1.65,0) -- node[above] {start} (q0.west);
  \draw[->, blue] (q0.east) -- node[above] {$1$} (q1.west);
  \draw[->, blue] (q1.east) -- node[above] {$1$} (q2.west);
  \draw[->, blue] (q2.south)
    .. controls (6.6,-2.2) and (0,-2.2) ..
    node[below, pos=.5] {$1$} (q0.south);

  \draw[->, dashed, teal] (q0.120)
    .. controls (-.87,1.65) and (.87,1.65) ..
    node[above, pos=.5] {$0$} (q0.60);
  \draw[->, dashed, blue] (q1.120)
    .. controls (2.43,1.65) and (4.17,1.65) ..
    node[above, pos=.5] {$0$} (q1.60);
  \draw[->, dashed, violet] (q2.120)
    .. controls (5.73,1.65) and (7.47,1.65) ..
    node[above, pos=.5] {$0$} (q2.60);
\end{tikzpicture}
```
````

#### Save edits as you go

If you want the code block to update while you draw, turn on **Live editing** under **Settings → TikZ Editor**. It’s off by default. You can still choose **Cancel** to undo the edits from that session, including the ones already written to the note. If something else edits the same block during the session, the plugin tells you when it can’t apply or undo your changes.

### Keep a diagram in its own file

Right-click a folder in the file explorer and choose **New TikZ**, or run **TikZ Editor: New TikZ** from the command palette. You’ll get a `.tikz` file that saves as you work. You can open existing `.tikz` and `.tex` files the same way you open other files in your vault. If the source has several `tikzpicture` environments, use the picture selector to switch between them.

If another plugin opens the file first, choose **Open in TikZ Editor** from the pane’s **More options** menu. You can switch back with **Back to default view**. To save the file immediately, use **Ctrl+S** or **Cmd+S**.

### Start drawing without creating a file

Run **TikZ Editor: Open diagram editor** from the command palette. The plugin keeps your draft and restores it when you reopen the editor. If you want to keep it as a note, use the pane’s save button or press **Ctrl+S** or **Cmd+S**. The new note goes in the root of your vault.

## Compatibility and troubleshooting

**Can I use my existing TikZ code?** Yes. If your diagram uses a command, option, or library the editor doesn’t support, parts of the preview may be missing or look different from a diagram compiled with LaTeX.

**Where is Edit TikZ code block?** Open the note in editing view and right-click inside a fenced block labeled `tikz`. Make sure the block has a closing fence.

The plugin stores settings, canvas view preferences, and your standalone draft in your vault’s plugin data.

## Development

Use Node.js 24 and npm to build from a fresh clone or a source archive.

```sh
npm ci
npm run build
npm run lint
```

The build writes `main.js` and `styles.css` at the repository root. Both files are required because the stylesheet includes the offline TeX glyph outlines. For a watched build, use `npm run dev`. On Windows, copy `install.local.example.json` to `install.local.json`, set `vaultPath`, then run `npm run build:install` to build and install into that vault.

Production builds use the fork's commit-pinned source archive from `package-lock.json`. To work on the fork locally, run `git submodule update --init --recursive` and `npm ci --ignore-scripts --prefix vendor/tikz-editor` before `npm run dev`. When updating the submodule revision, update the `tikz-editor` archive URL in `package.json` and refresh the lockfile to match.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the plugin’s structure and the [editor fork notes](https://github.com/kalmanmoshe/tikz-editor/tree/obsidian-integration/fork) for the upstream integration and sync procedure.

## Issues

If you run into a problem or have an idea for the plugin, open an issue on GitHub. For rendering problems, it helps to include a small TikZ example, your operating system, and the versions of Obsidian and TikZ Editor you’re using. [GitHub Issues](https://github.com/kalmanmoshe/obsidian-tikz-editor/issues)

## License and credits

The Obsidian plugin uses the [BSD Zero Clause License](LICENSE). It builds on [Dominik Peters’s TikZ Editor](https://github.com/DominikPeters/tikz-editor), licensed under the MIT License, through the [Obsidian integration fork](https://github.com/kalmanmoshe/tikz-editor/tree/obsidian-integration). The plugin tooling comes from the [Obsidian sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin).
