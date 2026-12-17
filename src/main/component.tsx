import * as React from 'react';
import { createPortal } from 'react-dom';
import * as ReactDOM from 'react-dom/client';
import { StyleSheetManager } from 'styled-components';

import {
  BbbPluginSdk,
  GenericContentSidekickArea,
  PluginApi,
} from 'bigbluebutton-html-plugin-sdk';

import SpeakerNotesPanel, {
  SPEAKER_NOTES_PANEL_ID,
} from '../speaker-notes-panel/component';
import PopupContent from '../popup/component';
import {
  close as closePopup,
  getSnapshot as getPopupSnapshot,
  subscribe as subscribeToPopup,
} from '../popup/store';

interface MainComponentProps {
  pluginUuid: string;
}

function MainComponent(
  { pluginUuid: uuid }: MainComponentProps,
): React.ReactElement<MainComponentProps> {
  BbbPluginSdk.initialize(uuid);
  const pluginApi: PluginApi = BbbPluginSdk.getPluginApi(uuid);
  const currentUserResult = pluginApi.useCurrentUser!();
  const shouldUnmountPlugin = pluginApi.useShouldUnmountPlugin!();
  const localeMessages = pluginApi.useLocaleMessages!();
  const popup = React.useSyncExternalStore(subscribeToPopup, getPopupSnapshot);
  const currentUser = currentUserResult?.data;
  const isModerator = currentUser?.role === 'MODERATOR';
  const canReadNotes = Boolean(currentUser?.presenter || isModerator);
  const messages = localeMessages.messages || {};

  React.useEffect(() => {
    if (shouldUnmountPlugin || (currentUser && !canReadNotes)) closePopup();
  }, [canReadNotes, currentUser, shouldUnmountPlugin]);

  React.useEffect(() => {
    if (popup.status !== 'open') return undefined;
    const closeOnPageHide = () => closePopup();
    window.addEventListener('pagehide', closeOnPageHide);
    return () => window.removeEventListener('pagehide', closeOnPageHide);
  }, [popup.status]);

  React.useEffect(() => () => closePopup(), []);

  React.useEffect(() => {
    if (!canReadNotes || !currentUser) {
      pluginApi.setGenericContentItems([]);
      return;
    }

    pluginApi.setGenericContentItems([
      new GenericContentSidekickArea({
        id: SPEAKER_NOTES_PANEL_ID,
        name: messages.menuLabel || 'Speaker notes',
        section: messages.section || 'Presentation',
        buttonIcon: 'presentation',
        open: false,
        dataTest: 'speaker-notes-sidebar-button',
        contentFunction: (element: HTMLElement) => {
          const root = ReactDOM.createRoot(element);
          root.render(
            <SpeakerNotesPanel
              isPresenter={currentUser.presenter}
              messages={messages}
              pluginApi={pluginApi}
            />,
          );
          return root;
        },
      }),
    ]);

    return () => {
      pluginApi.setGenericContentItems([]);
    };
  }, [
    canReadNotes,
    currentUser?.presenter,
    currentUser?.role,
    localeMessages.currentLocale,
    localeMessages.messages,
  ]);

  if (!popup.window || popup.window.closed) return null;
  const popupRoot = popup.window.document.getElementById('presentation-notes-popup-root');
  if (!popupRoot) return null;

  return createPortal(
    <StyleSheetManager target={popup.window.document.head}>
      <PopupContent
        isPresenter={Boolean(currentUser?.presenter)}
        messages={messages}
        pluginApi={pluginApi}
        popupWindow={popup.window}
      />
    </StyleSheetManager>,
    popupRoot,
  );
}

export default MainComponent;
