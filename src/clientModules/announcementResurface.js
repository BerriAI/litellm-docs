// Shows the announcement bar again for readers who dismissed an earlier one,
// whenever `announcementsVersion` in src/announcements.js changes.
//
// The stock theme does this by comparing `announcementBar.id` in
// docusaurus.config.js, but any edit to that file discards the whole bundler
// cache and makes the next build of every branch a cold one. This module runs
// before the theme reads its storage, so clearing the dismissal here is enough.
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import {announcementsVersion} from '../announcements';

const VERSION_KEY = 'litellm.announcement.version';
const DISMISS_KEY = 'docusaurus.announcement.dismiss';

if (ExecutionEnvironment.canUseDOM) {
  try {
    const seen = localStorage.getItem(VERSION_KEY);
    if (seen !== announcementsVersion) {
      localStorage.setItem(VERSION_KEY, announcementsVersion);
      // A first visit has nothing to resurface.
      if (seen !== null) localStorage.setItem(DISMISS_KEY, 'false');
    }
  } catch {
    // Storage is unavailable; the bar simply stays as the theme left it.
  }
}
