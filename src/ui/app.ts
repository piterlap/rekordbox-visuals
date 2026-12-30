import { startOutput } from './output';
import { startPanel } from './panel';
import { startPhone } from './phone';

const isPhone = matchMedia('(pointer: coarse) and (hover: none)').matches && Math.min(screen.width, screen.height) < 700;

if (new URLSearchParams(location.search).has('output')) startOutput();
else if (isPhone) startPhone();
else startPanel();
