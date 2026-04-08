Camarillo Darts - Clean Production Build

This build includes:
- King Seat / finals logic fix
- Hot Dog Shop location
- Step 7 Hot Dog Shop Weekly Series
- Full PDF/Excel exports
- Step 1 player stat edit/clear controls
- Firebase auto-connect via firebase-config.js

Recommended deployment:
1. Upload all files to a GitHub repository.
2. Enable GitHub Pages on the main branch / root folder.
3. In Firebase Console, add your GitHub Pages domain under Authentication -> Settings -> Authorized domains if you later enable Auth.
4. In Firestore Rules, publish the included starter rules, then tighten them later if needed.

For now, the app should auto-connect to your Firebase project on load.


Step 6 payout logic:
- Player Pot = players × buy-in
- Bar matches player pot adds another full Player Pot when selected
- Mystery Out Base = players × Mystery Out per player
- Bar matches Mystery Out adds another full Mystery Out Base when selected
- Tournament Prize Pool = Total Pot − Honey Pot − Total Mystery Out Pot
