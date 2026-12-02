"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiGet } from "@/lib/client/api";
import type { StudentOverview } from "@/lib/client/student";
import { buildStudentChrome, type StudentChrome } from "@/lib/client/student-chrome";

const EMPTY: StudentChrome = { context: null, badges: {}, nextSession: null };

const StudentChromeContext = createContext<StudentChrome>(EMPTY);

/**
 * Loads the student's live context once per navigation session: the top bar reads
 * the term and cohort from it, and the rail takes its counts from the same payload.
 * Nothing here blocks a page — the values arrive a beat after the shell paints.
 */
export function StudentChromeProvider({ children }: { children: ReactNode }) {
  const [chrome, setChrome] = useState<StudentChrome>(EMPTY);

  useEffect(() => {
    let live = true;
    apiGet<StudentOverview>("/api/student/overview")
      .then((data) => {
        if (live) setChrome(buildStudentChrome(data));
      })
      .catch(() => {
        // The chrome is decoration over real pages: a failed read leaves the shell plain.
      });
    return () => {
      live = false;
    };
  }, []);

  return <StudentChromeContext.Provider value={chrome}>{children}</StudentChromeContext.Provider>;
}

/** Reads the student context; mentor and admin portals get the empty value. */
export function useStudentChrome(): StudentChrome {
  return useContext(StudentChromeContext);
}
