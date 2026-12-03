// The default settings pass: resident mode, every flag off.
import { defineFollowDeviceScan, defineScans } from './scans.ts';

defineScans('default');
defineFollowDeviceScan('default');
