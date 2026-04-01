import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("voltosAPI", {
  login: (payload: { email: string; password: string }) =>
    ipcRenderer.invoke("voltos:login", payload),
  validateSession: (token: string | null) =>
    ipcRenderer.invoke("voltos:validate-session", { token }),
  logout: (token: string | null) =>
    ipcRenderer.invoke("voltos:logout", { token }),
  runDiagnosis: (payload: {
    token?: string | null;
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
  getCases: (token: string | null) =>
    ipcRenderer.invoke("voltos:get-cases", { token }),
  deleteCase: (payload: { token: string | null; id: number }) =>
    ipcRenderer.invoke("voltos:delete-case", payload),
});
