"use client";

import * as React from "react";
import Select, { type SingleValue } from "react-select";
import CountryFlag from "react-country-flag";
import countryList from "react-select-country-list";

type CountrySelectProps = {
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

type Option = { value: string; label: string };

export function CountrySelect({ value, onChange, className }: CountrySelectProps) {
  const options = React.useMemo<Option[]>(() => countryList().getData(), []);

  const selected = React.useMemo<Option>(() => {
    const found =
      options.find((o) => o.label === value) ||
      options.find((o) => o.value === value) ||
      options.find((o) => o.value === "AU") ||
      options[0];
    return found;
  }, [options, value]);

  const handleChange = (opt: SingleValue<Option>) => {
    if (!opt) return;
    // Store human-readable label (e.g. "Australia") to match existing data.
    onChange(opt.label);
  };

  return (
    <div className={className}>
      <Select
        classNamePrefix="country-select"
        options={options}
        value={selected}
        onChange={handleChange}
        isClearable={false}
        styles={{
          control: (base) => ({
            ...base,
            minHeight: "44px",
            borderRadius: 8,
            borderColor: "hsl(var(--border))",
            boxShadow: "none",
            "&:hover": { borderColor: "hsl(var(--border))" },
          }),
          valueContainer: (base) => ({
            ...base,
            paddingLeft: 8,
          }),
          menu: (base) => ({
            ...base,
            zIndex: 40,
          }),
        }}
        formatOptionLabel={(opt: Option) => (
          <div className="flex items-center gap-2">
            <CountryFlag svg countryCode={opt.value} style={{ width: "1.1em", height: "1.1em" }} />
            <span>{opt.label}</span>
          </div>
        )}
      />
    </div>
  );
}

