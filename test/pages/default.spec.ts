// The default settings pass: resident mode, every flag off.
import {
  defineFollowDeviceScan,
  defineHeaderMenusCheck,
  defineScans,
} from './scans.ts';

defineScans('default');
defineFollowDeviceScan('default');
defineHeaderMenusCheck('default');
