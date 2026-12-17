# Contributing

Bug reports, translations and focused pull requests are welcome.

1. `npm install`, then `npm run dev` and open <http://localhost:4600>.
2. Make your change in `src/`.
3. Run `npm test` and `npm run build`. `MyAi.html` belongs into the same commit, because people
   download it directly. CI checks that it matches the source.

Please keep to these rules:

- **Anybody must understand it.** No technical terms in the interface. Say what happens and what
  to do next.
- **What looks like data is data.** Cells, threads and numbers show the real net. Staging is fine
  as long as it is listed in [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md).
- **Nothing leaves the device.** No network requests and no runtime dependencies.
- **Both languages.** Every text exists in `src/lang/en.js` and `src/lang/de.js`.

## Security

Files from other people are untrusted input. If you find a way to make MyAi run or leak something
through a shared file, please use *Security → Report a vulnerability* on GitHub instead of a
public issue.
