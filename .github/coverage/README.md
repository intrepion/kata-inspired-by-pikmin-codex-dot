# Morrow Garden authored coverage

Run with Node.js 24, from the repository root:

```sh
npm ci --prefix .github/coverage
npm --prefix .github/coverage run coverage
```

This report measures all three authored TypeScript runtime modules, excluding test and build tooling. The shipped simulation suite runs unchanged alongside the controller and 3D scene regressions. DOM and Three.js boundaries are test doubles: tests verify gameplay wiring, scene state and lifecycle, not WebGL raster fidelity. Unloaded authored code contributes zero coverage.
