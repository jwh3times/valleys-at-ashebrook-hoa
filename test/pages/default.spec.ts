// The default settings pass: resident mode, every flag off.
import {
  defineBandColourCheck,
  defineFollowDeviceScan,
  defineHeaderMenusCheck,
  defineListFiltersCheck,
  defineScans,
} from './scans.ts';

defineScans('default');
defineFollowDeviceScan('default');
defineHeaderMenusCheck('default');
defineBandColourCheck('default');
defineListFiltersCheck('default');
