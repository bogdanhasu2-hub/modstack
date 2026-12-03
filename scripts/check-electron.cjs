const { app } = require("electron");
console.log("electron-app", Boolean(app), process.versions.electron);
app.whenReady().then(() => { console.log("ready"); app.quit(); });
