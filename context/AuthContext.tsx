import { SavedServer, SavedServerInput } from "@/types/server";
import {
  clearStoredCredentials,
  getStoredCredentials,
  storeCredentials,
} from "@/utils/authStorage";
import { base64Encode } from "@/utils/base64";
import {
  deleteServer as deleteServerFromStorage,
  findServerById,
  getActiveServerId,
  getSavedServers,
  saveServer as saveServerToStorage,
  setActiveServerId,
  updateServer as updateServerInStorage,
} from "@/utils/serverStorage";
import { normalizeUrl } from "@/utils/url";
import {
  clearWidgetCredentials,
  saveCredentialsToWidget,
  saveDefaultTemplateToWidget,
} from "@/widgets/storage";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { NativeModules, Platform } from "react-native";

interface AuthState {
  apiUrl: string | null;
  username: string | null;
  password: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

// Get launch arguments for test auto-login (async)
async function getTestLaunchArgs(): Promise<{
  apiUrl?: string;
  username?: string;
  password?: string;
} | null> {
  try {
    if (Platform.OS === "android" && NativeModules.DetoxTestingArgs) {
      const launchArgs = await NativeModules.DetoxTestingArgs.getLaunchArgs();
      if (
        launchArgs?.detoxTestApiUrl &&
        launchArgs?.detoxTestUsername &&
        launchArgs?.detoxTestPassword
      ) {
        return {
          apiUrl: launchArgs.detoxTestApiUrl,
          username: launchArgs.detoxTestUsername,
          password: launchArgs.detoxTestPassword,
        };
      }
    }
  } catch {
    // Not in test mode
  }
  return null;
}

interface AuthContextType extends AuthState {
  login: (
    apiUrl: string,
    username: string,
    password: string,
    save?: boolean,
  ) => Promise<boolean>;
  logout: () => Promise<void>;
  // Multi-server methods
  savedServers: SavedServer[];
  activeServerId: string | null;
  switchServer: (serverId: string) => Promise<boolean>;
  saveCurrentServer: (nickname?: string) => Promise<SavedServer | null>;
  updateServer: (
    id: string,
    updates: Partial<SavedServerInput>,
  ) => Promise<void>;
  deleteServer: (id: string) => Promise<void>;
  refreshSavedServers: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({
    apiUrl: null,
    username: null,
    password: null,
    isAuthenticated: false,
    isLoading: true,
  });
  const [savedServers, setSavedServers] = useState<SavedServer[]>([]);
  const [activeServerId, setActiveServerIdState] = useState<string | null>(
    null,
  );
  const activeServer = useMemo(
    () => savedServers.find((server) => server.id === activeServerId),
    [activeServerId, savedServers],
  );

  useEffect(() => {
    if (state.isLoading) return;
    void saveDefaultTemplateToWidget(
      state.isAuthenticated
        ? (activeServer?.defaultCaptureTemplate ?? null)
        : null,
    );
  }, [
    activeServer?.defaultCaptureTemplate,
    activeServer?.id,
    state.apiUrl,
    state.isAuthenticated,
    state.isLoading,
    state.password,
    state.username,
  ]);

  const refreshSavedServers = useCallback(async () => {
    const servers = await getSavedServers();
    setSavedServers(servers);
  }, []);

  useEffect(() => {
    loadStoredCredentials();

    async function loadStoredCredentials() {
      try {
        // Fetch independent startup storage reads concurrently to minimize
        // splash-screen latency.
        const [servers, storedActiveId, testArgs, storedCredentials] =
          await Promise.all([
            getSavedServers(),
            getActiveServerId(),
            getTestLaunchArgs(),
            getStoredCredentials(),
          ]);

        setSavedServers(servers);
        setActiveServerIdState(storedActiveId);

        // Check for test launch args first (for Detox auto-login)
        if (testArgs?.apiUrl && testArgs?.username && testArgs?.password) {
          setState({
            apiUrl: testArgs.apiUrl,
            username: testArgs.username,
            password: testArgs.password,
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }

        const { apiUrl, username, password } = storedCredentials;

        if (apiUrl && username && password) {
          // Repair the active-server linkage. Sessions from older versions can
          // have credentials without a saved-server entry, or an active id
          // pointing at a server that no longer exists. Settings stored on the
          // active server (default capture template, watch custom view) then
          // silently fail to save.
          let activeServer =
            servers.find((server) => server.id === storedActiveId) ??
            servers.find(
              (server) =>
                server.apiUrl === apiUrl && server.username === username,
            );
          try {
            if (!activeServer) {
              activeServer = await saveServerToStorage({
                apiUrl,
                username,
                password,
              });
              await refreshSavedServers();
            }
            if (activeServer.id !== storedActiveId) {
              await setActiveServerId(activeServer.id);
              setActiveServerIdState(activeServer.id);
            }
          } catch (error) {
            // The repair is best-effort: a storage failure here must never
            // log the user out of an otherwise-valid session.
            console.error("Failed to repair active server:", error);
          }
          // Sync widget/watch credentials without blocking app startup.
          void Promise.resolve(
            saveCredentialsToWidget(
              apiUrl,
              username,
              password,
              activeServer?.watchCustomView,
            ),
          ).catch((error) => {
            console.warn("Failed to sync widget credentials:", error);
          });
          setState({
            apiUrl,
            username,
            password,
            isAuthenticated: true,
            isLoading: false,
          });
        } else {
          setState((prev) => ({ ...prev, isLoading: false }));
        }
      } catch (error) {
        console.error("Failed to load credentials:", error);
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    }
  }, [refreshSavedServers]);

  const login = useCallback(
    async (
      apiUrl: string,
      username: string,
      password: string,
      save: boolean = true,
    ): Promise<boolean> => {
      // Abort the credential test if the server never responds so login can't
      // hang forever. 15s matches the OrgAgendaApi default timeout. The timer
      // guards ONLY the fetch below — the post-fetch credential/storage work is
      // not subject to it, so a slow (but responsive) server can't cause an
      // unrelated post-fetch error to be misreported as a connection failure.
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15_000);

      let normalizedUrl: string;
      let response: Response;
      try {
        normalizedUrl = normalizeUrl(apiUrl);
        // Test the credentials by hitting the /capture-templates endpoint
        response = await fetch(`${normalizedUrl}/capture-templates`, {
          headers: {
            Authorization: `Basic ${base64Encode(`${username}:${password}`)}`,
          },
          signal: controller.signal,
        });
      } catch (error) {
        // Only the fetch is guarded by the abort timer, so an abort caught here
        // unambiguously means the request itself timed out.
        if (controller.signal.aborted) {
          // Surface timeouts distinctly so the login screen shows the
          // connection-failure copy rather than "invalid credentials".
          console.error("Login timed out after 15s");
          throw new Error("Connection failed. Check the URL and try again.");
        }
        console.error("Login failed:", error);
        return false;
      } finally {
        // Clear as soon as the fetch settles so the timer can't fire during the
        // post-fetch work below and flip controller.signal.aborted after the
        // fact. The finally acts as a safety net for both the resolve and throw
        // paths.
        clearTimeout(timeoutId);
      }

      try {
        if (response.ok) {
          await storeCredentials({ apiUrl: normalizedUrl, username, password });

          let serverForSync: SavedServer | undefined;

          // Server-list bookkeeping must never fail an otherwise-successful
          // login — the credentials are validated and already stored above.
          try {
            // Save to server list if requested
            if (save) {
              // Check if server already exists
              const currentServers = await getSavedServers();
              const existing = currentServers.find(
                (s) => s.apiUrl === normalizedUrl && s.username === username,
              );
              if (!existing) {
                const newServer = await saveServerToStorage({
                  apiUrl: normalizedUrl,
                  username,
                  password,
                });
                serverForSync = newServer;
                await setActiveServerId(newServer.id);
                setActiveServerIdState(newServer.id);
                await refreshSavedServers();
              } else {
                serverForSync = existing;
                // Always keep the stored password up to date (secure store).
                await updateServerInStorage(existing.id, { password });
                await refreshSavedServers();
                await setActiveServerId(existing.id);
                setActiveServerIdState(existing.id);
              }
            } else {
              const currentServers = await getSavedServers();
              serverForSync = currentServers.find(
                (server) =>
                  server.apiUrl === normalizedUrl &&
                  server.username === username,
              );
            }
          } catch (error) {
            console.error("Failed to update saved servers after login:", error);
          }

          // Save for the Android widget and sync the selected per-server view
          // to Wear OS after resolving which saved server is active.
          await saveCredentialsToWidget(
            normalizedUrl,
            username,
            password,
            serverForSync?.watchCustomView,
          );

          setState({
            apiUrl: normalizedUrl,
            username,
            password,
            isAuthenticated: true,
            isLoading: false,
          });

          return true;
        }

        return false;
      } catch (error) {
        // Post-fetch failures are never timeouts, so they must not surface the
        // connection-failure copy.
        console.error("Login failed:", error);
        return false;
      }
    },
    [refreshSavedServers],
  );

  const logout = useCallback(async () => {
    await clearStoredCredentials();

    // Also clear widget credentials
    await clearWidgetCredentials();

    // Clear active server id but keep saved servers
    await setActiveServerId(null);
    setActiveServerIdState(null);

    setState({
      apiUrl: null,
      username: null,
      password: null,
      isAuthenticated: false,
      isLoading: false,
    });
  }, []);

  const switchServer = useCallback(
    async (serverId: string): Promise<boolean> => {
      const server = await findServerById(serverId);
      if (!server) return false;

      const success = await login(
        server.apiUrl,
        server.username,
        server.password,
        false,
      );
      if (success) {
        await setActiveServerId(serverId);
        setActiveServerIdState(serverId);
        // Drop all cached server state so nothing from the previous server
        // can render; screens refetch against the new server's identity keys.
        queryClient.clear();
      }
      return success;
    },
    [login, queryClient],
  );

  const saveCurrentServer = useCallback(
    async (nickname?: string): Promise<SavedServer | null> => {
      if (!state.apiUrl || !state.username || !state.password) return null;

      const newServer = await saveServerToStorage({
        nickname,
        apiUrl: state.apiUrl,
        username: state.username,
        password: state.password,
      });

      await setActiveServerId(newServer.id);
      setActiveServerIdState(newServer.id);
      await saveCredentialsToWidget(
        newServer.apiUrl,
        newServer.username,
        state.password,
        newServer.watchCustomView,
      );
      await refreshSavedServers();
      return newServer;
    },
    [state.apiUrl, state.username, state.password, refreshSavedServers],
  );

  const handleUpdateServer = useCallback(
    async (id: string, updates: Partial<SavedServerInput>): Promise<void> => {
      await updateServerInStorage(id, updates);
      await refreshSavedServers();

      // If updating the active server, update current credentials too
      if (id === activeServerId && state.isAuthenticated) {
        const updated = await findServerById(id);
        if (updated) {
          await saveCredentialsToWidget(
            updated.apiUrl,
            updated.username,
            updated.password,
            updated.watchCustomView,
          );
          setState((prev) => ({
            ...prev,
            apiUrl: updated.apiUrl,
            username: updated.username,
            password: updated.password,
          }));
        }
      }
    },
    [activeServerId, state.isAuthenticated, refreshSavedServers],
  );

  const handleDeleteServer = useCallback(
    async (id: string): Promise<void> => {
      await deleteServerFromStorage(id);
      await refreshSavedServers();

      // If deleting the active server, clear active server id
      if (id === activeServerId) {
        await setActiveServerId(null);
        setActiveServerIdState(null);
      }
    },
    [activeServerId, refreshSavedServers],
  );

  const value = useMemo<AuthContextType>(
    () => ({
      ...state,
      login,
      logout,
      savedServers,
      activeServerId,
      switchServer,
      saveCurrentServer,
      updateServer: handleUpdateServer,
      deleteServer: handleDeleteServer,
      refreshSavedServers,
    }),
    [
      state,
      login,
      logout,
      savedServers,
      activeServerId,
      switchServer,
      saveCurrentServer,
      handleUpdateServer,
      handleDeleteServer,
      refreshSavedServers,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
