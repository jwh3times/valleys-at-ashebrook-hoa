// The default settings pass: resident mode, every flag off.
import {
  defineBandColourCheck,
  defineDetailTabsCheck,
  defineElectionStatementsCheck,
  defineFollowDeviceScan,
  defineHeaderMenusCheck,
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
