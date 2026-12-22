"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

export function useApiResource<T>(path: string) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ path: string; data: T | null; loading: boolean; error: string }>({
    path,
    data: null,
    loading: true,
    error: "",
  });

  useEffect(() => {
    let active = true;
    apiRequest<T>(path)
      .then((result) => {
        if (active) setState({ path, data: result, loading: false, error: "" });
      })
      .catch((cause: unknown) => {
        if (active) setState({ path, data: null, loading: false, error: cause instanceof Error ? cause.message : "Data gagal dimuat." });
      });

    return () => {
      active = false;
    };
  }, [path, revision]);

  const reload = useCallback(() => {
    setState((current) => ({ ...current, path, loading: true, error: "" }));
    setRevision((value) => value + 1);
  }, [path]);

  return {
    data: state.path === path ? state.data : null,
    loading: state.path !== path || state.loading,
    error: state.path === path ? state.error : "",
    reload,
  };
}
