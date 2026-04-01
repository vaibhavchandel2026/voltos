import { app, BrowserWindow, dialog } from "electron";
import fs from "fs";
import path from "path";

let mainWindow: BrowserWindow | null = null;
let logFilePath = "";

function writeRuntimeLog(message: string) {
  if (!logFilePath) {
    return;
  }

  const line = `[${new Date().toISOString()}] ${message}\n`;
  fs.appendFileSync(logFilePath, line, "utf8");
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 980,
    minWidth: 1280,
    minHeight: 820,
    backgroundColor: "#f8fbff",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    const message = `did-fail-load code=${errorCode} description=${errorDescription} url=${validatedURL}`;
    writeRuntimeLog(message);
    dialog.showErrorBox("VoltOS Load Error", message);
  });

  mainWindow.webContents.on("console-message", (_event, level, message, line, sourceId) => {
    writeRuntimeLog(`console level=${level} source=${sourceId}:${line} message=${message}`);
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    writeRuntimeLog(`render-process-gone reason=${details.reason} exitCode=${details.exitCode}`);
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools({ mode: "detach" });
  }
}

app.whenReady().then(() => {
  logFilePath = path.join(app.getPath("userData"), "voltos-electron.log");
  writeRuntimeLog(`app-ready packaged=${app.isPackaged}`);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
