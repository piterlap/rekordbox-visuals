import { startOutput } from './output';
import { startPanel } from './panel';

if (new URLSearchParams(location.search).has('output')) startOutput();
else startPanel();
