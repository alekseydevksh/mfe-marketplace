import type { RemoteModules } from '@mp/contracts/remotes';

import { Header } from '../Header';

/** `header/Header`: the public surface of this remote (design.md 3.3). */
const headerModule: RemoteModules['header/Header'] = { default: Header };

export default headerModule.default;
