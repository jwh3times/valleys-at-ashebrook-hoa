// The default settings pass: resident mode, every flag off.
import {
  defineAdminEditorCheck,
  defineBandColourCheck,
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
  defineScans,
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
defineGovernancePanelsCheck('default');
