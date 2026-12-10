/**
 * Announcement bar entries, newest first.
 *
 * The bar rotates through every entry that is currently live. One entry means
 * no rotation. Rendered by src/theme/AnnouncementBar/Content.
 *
 * Each entry:
 *   id         stable key, only used for React reconciliation
 *   html       the bar's inner HTML. Wrap the whole thing in one
 *              <a class="announcement-link"> so the stretched link in
 *              custom.css makes the entire bar clickable. Nested anchors do
 *              not work, so the call to action is part of that one link.
 *   startsAt   optional ISO instant before which the entry is hidden
 *   expiresAt  optional ISO instant at and after which the entry is hidden
 *
 * Dates are instants in UTC, so write the offset out rather than relying on
 * the reader's zone. US Pacific is UTC-7 until 1 November 2026 and UTC-8
 * after it, so 8:30 AM PT on 23 October is 15:30Z.
 *
 * Entries with no expiresAt are evergreen and are what the server renders,
 * because the build cannot know the reader's clock. See the Content component.
 */

/**
 * Change this to show the bar again to readers who dismissed it, usually when
 * adding an entry. It replaces bumping `announcementBar.id` in
 * docusaurus.config.js, which forces a cold build; see
 * src/clientModules/announcementResurface.js.
 */
export const announcementsVersion = 'devin_workshop_dec_11_2026_decisions_api';

export const announcements = [
  {
    id: 'devin_workshop_2026_12_11',
    // Ends when the workshop ends: 11 December 2026, 12:00 PM PT (UTC-8).
    expiresAt: '2026-12-11T20:00:00Z',
    html:
      '<a class="announcement-link" href="https://www.crowdcast.io/c/vnwm4wwgkey4" target="_blank" rel="noopener noreferrer">' +
      '<strong>Seats are filling up for our free Moyai workshop.</strong> ' +
      'Live on Crowdcast, Friday, Dec 11 at 11:00 AM PT. Grab your free spot &rarr;</a>',
  },
  {
    id: 'decisions_api_2026_10',
    html:
      '<a class="announcement-link" href="/docs/decisions">' +
      '<strong>Decisions API is here.</strong> Call Gemini Decision 1, Jev, Clef or any decision model ' +
      'through one /v1/decisions endpoint. &rarr;</a>',
  },
];

export default announcements;
