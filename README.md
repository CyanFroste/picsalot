<div align="center">

<img src="./assets/icons/logo.png" height="120px" alt="Picsalot Logo" title="Picsalot" />

<br>

# Picsalot

A simple batch image editor for **Windows** and **Linux**.

[![Downloads count](https://img.shields.io/github/downloads/CyanFroste/picsalot/total.svg)](https://github.com/CyanFroste/picsalot/releases)
[![Latest version](https://img.shields.io/github/v/release/CyanFroste/picsalot?label=latest&color=2596be)](https://github.com/CyanFroste/picsalot/releases/latest)
[![License](https://img.shields.io/github/license/CyanFroste/picsalot?label=license&color=green)](https://github.com/CyanFroste/picsalot/blob/main/LICENSE)

</div>

### Download

- **Recommended:** Download and install using the latest installer from [GitHub Releases](https://github.com/CyanFroste/picsalot/releases/latest).

### Main Features

- Crop, flip, and resize images (`jpg`, `jpeg`, `png`, `webp`) with aspect ratio presets
- Rename output files with live validation
- Non-destructive output to `picsalot-output/` with optional move-originals-to-Trash after editing
- Fast virtualized thumbnail Explorer with multi-select batch resize, reset, and Trash actions
- Trash history popover with quick folder access
- Offline OCR text scanning
- Keyboard shortcuts (`Ctrl + B` for Explorer, `ArrowLeft` / `ArrowRight` to navigate, `Delete` to trash)

---

### Development

Found a bug or have a feature request? Please open an [ISSUE](https://github.com/CyanFroste/picsalot/issues) to get it fixed.

Made with Rust, Tauri, TypeScript and React.  
Thanks to [ocrs](https://github.com/robertknight/ocrs) and [rten](https://github.com/robertknight/rten) for offline OCR.

#### Local Commands

```powershell
pnpm install       # Install dependencies
pnpm dev           # Run Tauri + Vite in development mode
pnpm vite:build    # Type-check and build frontend
.\build.ps1        # Build release artifacts into bin/ and clean up build/
```

### [License](https://github.com/CyanFroste/picsalot/blob/main/LICENSE)

Copyright © 2026 Cyan Froste

Picsalot is licensed under the Apache License, Version 2.0.  
See the [LICENSE](https://github.com/CyanFroste/picsalot/blob/main/LICENSE) file for more details.

#### Icons

- [Lucide Icons](https://lucide.dev/icons/)
