import { handleWorkspace } from '../server/workspace.js';

export default {
  fetch(request: Request) {
    return handleWorkspace(request, {
      url: process.env.VITE_SUPABASE_URL,
      key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    });
  },
};
