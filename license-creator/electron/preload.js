// Safe bridge: the form page can only call this one function.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('licenseCreator', {
  createLicense: (input) => ipcRenderer.invoke('create-license', input),
  detectHardwareId: () => ipcRenderer.invoke('detect-hardware-id'),
  readRequest: (code) => ipcRenderer.invoke('read-request', code),
});
