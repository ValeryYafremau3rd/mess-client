const { app, BrowserWindow } = require('electron');
const serve = require('electron-serve').default;
const loadURL = serve({ directory: 'dist' });

/**
 * Open the exported web client in an Electron window with context isolation and Node integration disabled.
 *
 * @returns No value; creates and loads the desktop window.
 */
function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Mess',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  loadURL(win);
}

app.on('ready', createWindow);
