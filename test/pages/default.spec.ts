// The default settings pass: resident mode, every flag off.
import {
  defineAdminEditorCheck,
  defineAdminQueueCheck,
  defineBandColourCheck,
  defineContentEditorsCheck,
  defineDetailTabsCheck,
  defineElectionStatementsCheck,
  defineFollowDeviceScan,
  defineGovernancePanelsCheck,
  defineHeaderMenusCheck,
  defineHomeCalendarCheck,
  defineHomeSearchCheck,
  defineHomeTabsCheck,
  defineLibraryCheck,
  defineListFiltersCheck,
  defineRosterCheck,
  defineScans,
  defineToolsPanelsCheck,
} from './scans.ts';

defineScans('default');
defineFollowDeviceScan('default');
defineHeaderMenusCheck('default');
defineBandColourCheck('default');
defineListFiltersCheck('default');
defineDetailTabsCheck('default');
defineElectionStatementsCheck('default');
defineHomeTabsCheck('default');
defineLibraryCheck('default');
defineHomeSearchCheck('default');
defineHomeCalendarCheck('default');
defineAdminEditorCheck('default');
defineAdminQueueCheck('default');
defineContentEditorsCheck('default');
defineRosterCheck('default');
defineGovernancePanelsCheck('default');
defineToolsPanelsCheck('default');
