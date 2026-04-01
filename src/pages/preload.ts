import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("voltosAPI", {
  runDiagnosis: (payload: {
    model?: string;
    current?: string | number;
    text?: string;
    message?: string;
    panicText?: string;
    restoreText?: string;
    mediaType?: string;
    imageText?: string;
    conversationId?: string;
    phone?: string;
    technician?: string;
    symptom?: string;
  }) => ipcRenderer.invoke("voltos:run-diagnosis", payload),
});