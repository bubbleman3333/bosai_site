import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { CONTEXT_MENU_ID, CONTEXT_MENU_TITLE, handleSelection } from '../core/contextMenu';
import { store } from '../storage/browserStore';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.removeAll(() => {
      browser.contextMenus.create({
        id: CONTEXT_MENU_ID,
        title: CONTEXT_MENU_TITLE,
        contexts: ['selection'],
      });
    });
  });

  browser.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId !== CONTEXT_MENU_ID) return;
    void handleSelection(info.selectionText, {
      setPendingPrice: (price) => store.setPendingPrice(price),
      openPopup: async () => {
        if (typeof browser.action.openPopup !== 'function') throw new Error('openPopup unavailable');
        await browser.action.openPopup();
      },
      setBadge: async (text) => {
        await browser.action.setBadgeBackgroundColor({ color: '#C2560A' });
        await browser.action.setBadgeText({ text });
      },
    });
  });
});
