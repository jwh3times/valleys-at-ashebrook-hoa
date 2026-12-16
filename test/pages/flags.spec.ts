// The flags-on pass: officialMode and liveVotingEnabled on, with an open
// seeded election, over the routes marked flag-sensitive. It also carries
// photo mode with a seeded synthetic hero photo (#742).
import {
  defineHeroPhotoCheck,
  defineScans,
  defineToolsPanelsCheck,
} from './scans.ts';

defineScans('flags');
defineHeroPhotoCheck('flags');
// Site Settings with the seeded hero photo stored (#754).
defineToolsPanelsCheck('flags', ['/admin/site-settings']);
