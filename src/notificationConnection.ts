import { useEffect } from "react";
import {
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from "@microsoft/signalr";
import { cache, realtimeAccessToken } from "./api";

export function useNotificationConnection(user: string | undefined) {
  useEffect(() => {
    if (!user) return;
    let disposed = false;
    let retry: number | undefined;
    const connection = new HubConnectionBuilder()
      .withUrl("/api/v1/hubs/notifications", {
        accessTokenFactory: realtimeAccessToken,
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();

    const refresh = () => {
      if (!disposed)
        void cache.invalidateQueries({ queryKey: ["notifications", user] });
    };
    function schedule() {
      if (disposed || retry !== undefined) return;
      retry = window.setTimeout(() => {
        retry = undefined;
        void start();
      }, 5000);
    }
    async function start() {
      if (disposed || connection.state !== HubConnectionState.Disconnected)
        return;
      try {
        await connection.start();
        refresh();
      } catch {
        schedule();
      }
    }

    connection.on("NotificationsChanged", refresh);
    connection.onreconnected(refresh);
    connection.onclose(schedule);
    void start();
    return () => {
      disposed = true;
      if (retry !== undefined) window.clearTimeout(retry);
      connection.off("NotificationsChanged", refresh);
      void connection.stop().catch(() => {});
    };
  }, [user]);
}
