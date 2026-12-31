'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') return () => {};
  const listener = (_event, payload) => {
    try { callback(payload); } catch (err) { console.error(`[NezhaSky] ${channel} listener`, err); }
  };
  ipcRenderer.on(channel, listener);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    ipcRenderer.removeListener(channel, listener);
  };
}

contextBridge.exposeInMainWorld('nezha', Object.freeze({
  getState: () => ipcRenderer.invoke('app:get-state'),
  login: payload => ipcRenderer.invoke('auth:login', payload),
  logout: () => ipcRenderer.invoke('auth:logout'),
  refresh: () => ipcRenderer.invoke('data:refresh'),
  updateSettings: patch => ipcRenderer.invoke('settings:update', patch),
  openDrawer: open => ipcRenderer.invoke('settings:open-drawer', !!open),
  setDockPinned: pinned => ipcRenderer.invoke('dock:set-pinned', !!pinned),
  hide: () => ipcRenderer.invoke('win:hide'),
  openExternal: url => ipcRenderer.invoke('ext:open', url),
  quit: () => ipcRenderer.invoke('app:quit'),
  dockHover: inside => ipcRenderer.send('dock:hover', !!inside),
  dragStart: (x, y) => ipcRenderer.send('win:drag-start', Number(x), Number(y)),
  dragMove: (x, y) => ipcRenderer.send('win:drag', Number(x), Number(y)),
  dragEnd: () => ipcRenderer.send('win:drag-end'),
  getUpdateState: () => ipcRenderer.invoke('update:get-state'),
  checkUpdate: url => ipcRenderer.invoke('update:check', url),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  setUpdateSource: url => ipcRenderer.invoke('update:set-source', url),
  onState: callback => subscribe('state:changed', callback),
  onPillState: callback => subscribe('state:pill', callback),
  onVisibility: callback => subscribe('win:visibility', callback),
  onTrim: callback => subscribe('renderer:trim', callback),
  onToast: callback => subscribe('app:toast', callback),
  onUpdateStatus: callback => subscribe('update:status', callback)
}));
