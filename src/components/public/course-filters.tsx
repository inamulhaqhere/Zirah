"use client";

import { useRef } from "react";
import { Search } from "lucide-react";
import { Input, Select } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { DIVISIONS, LEVELS } from "./format";

export interface CourseFilterValues {
  division: string | null;
  level: string | null;
  q: string | null;
  sort: string | null;
}

const SORTS = [
  { value: "", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "shortest", label: "Shortest first" },
] as const;

/**
 * Catalogue filters as a plain GET form, so the URL stays shareable and the
 * page works without JavaScript (the search button submits it). When
 * JavaScript is available, the level select and division chips submit on change.
 */
export function CourseFilters({ division, level, q, sort }: CourseFilterValues) {
  const formRef = useRef<HTMLFormElement>(null);
  const submit = () => formRef.current?.requestSubmit();

  return (
    <form
      ref={formRef}
      action="/courses"
      method="get"
      role="search"
      aria-label="Filter courses"
      className="flex flex-col gap-5"
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_13rem_13rem]">
        <div className="relative">
          <label htmlFor="course-search" className="sr-only">
            Search courses
          </label>
          <Input
            id="course-search"
            type="search"
            name="q"
            defaultValue={q ?? ""}
            maxLength={100}
            placeholder="Search by title, topic or course code"
            className="pr-12 pl-3.5"
          />
          <button
            type="submit"
            className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-mist hover:text-red"
          >
            <Search className="size-4" strokeWidth={2} aria-hidden />
            <span className="sr-only">Search</span>
          </button>
        </div>

        <Select
          aria-label="Level"
          name="level"
          defaultValue={level ?? ""}
          onChange={submit}
          wrapperClassName="md:w-64"
        >
          <option value="">All levels</option>
          {LEVELS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>

        <Select aria-label="Sort courses" name="sort" defaultValue={sort ?? ""} onChange={submit}>
          {SORTS.map((item) => (
            <option key={item.value || "newest"} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
      </div>

      <fieldset>
        <legend className="sr-only">Division</legend>
        <div className="flex flex-wrap gap-2">
          {[{ value: "", label: "All divisions" }, ...DIVISIONS].map((item) => {
            const checked = (division ?? "") === item.value;
            return (
              <label key={item.value || "all"} className="relative inline-flex cursor-pointer">
                <input
                  type="radio"
                  name="division"
                  value={item.value}
                  defaultChecked={checked}
                  onChange={submit}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                    "text-ink-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-red",
                    checked ? "border-ink bg-ink text-white" : "border-ink-300 bg-white hover:border-ink"
                  )}
                >
                  {item.label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </form>
  );
}
