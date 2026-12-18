// @ts-check
import { APP_NAME, APP_VERSION } from './config.js';
import { $ } from './dom.js';
import { environmentOf, isLiveView, pullRequestOf } from './environment.js';
import { commitOf, footerText } from './footer.js';
import { renderShell, renderPageHeader } from './shell.js';
import { wireDrawer } from './drawer.js';

document.title = APP_NAME;

const root = $('#app');
renderShell(root, {
  active: 'accounts',
  footer: footerText({
    name: APP_NAME,
    version: APP_VERSION,
    environment: environmentOf(location.hostname),
    pullRequest: pullRequestOf(location.pathname),
    live: isLiveView(location.pathname),
    commit: commitOf(document),
  }),
});
wireDrawer();
// The Accounts page itself arrives with its own PR; until then its slot shows only the title.
renderPageHeader($('#page'), { title: 'Accounts' });
