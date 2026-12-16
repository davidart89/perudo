# Perudo

Your phone is the cup. Shake to roll, hold to peek, lift on dudo, and keep score on one phone.

Play: https://davidart89.github.io/perudo/ (open it on a phone and follow the steps to add it to the home screen)

- Plain HTML, CSS and JavaScript. No build step, accounts or tracking. Works offline once added.
- Games stay on the phone that keeps score. Finished games are saved under `perudo.games` in local storage, ready for lifetime wins.
- `node test.js` checks the bidding and scoring rules.
- To release a change, bump `VERSION` in `sw.js` and push. Phones pick it up the second time the app is opened.

Wood and leather textures: Poly Haven (CC0). Title font: Alegreya (SIL Open Font License).
