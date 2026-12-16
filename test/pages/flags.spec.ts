// The flags-on pass: officialMode and liveVotingEnabled on, with an open
// seeded election, over the routes marked flag-sensitive. It also carries
// photo mode with a seeded synthetic hero photo (#742).
import {
  defineAdminQueueCheck,
  defineHeroPhotoCheck,
  defineScans,
} from './scans.ts';

defineScans('flags');
defineHeroPhotoCheck('flags');
defineAdminQueueCheck('flags');
