import DatePicker from "react-datepicker";
import { format } from "date-fns";
import { parseDate } from "../format";
import { inputClass } from "./Field";

type Props = {
  id: string;
  value: string | null;
  onChange: (value: string | null) => void;
  withTime?: boolean;
  placeholder?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** A date picker that reads and writes ISO strings and shows dates day first (concern 7). */
export function DateField({ id, value, onChange, withTime = false, placeholder, ...aria }: Props) {
  return (
    <DatePicker
      id={id}
      selected={value ? parseDate(value) : null}
      onChange={(date: Date | null) =>
        onChange(date ? format(date, withTime ? "yyyy-MM-dd'T'HH:mm:ss" : "yyyy-MM-dd") : null)
      }
      dateFormat={withTime ? "dd.MM.yyyy HH:mm" : "dd.MM.yyyy"}
      showTimeSelect={withTime}
      timeFormat="HH:mm"
      timeIntervals={15}
      timeCaption="Time"
      calendarStartDay={1}
      placeholderText={placeholder ?? (withTime ? "dd.mm.yyyy hh:mm" : "dd.mm.yyyy")}
      className={inputClass}
      wrapperClassName="date-field"
      popperPlacement="bottom-start"
      autoComplete="off"
      ariaInvalid={aria["aria-invalid"] ? "true" : undefined}
      ariaDescribedBy={aria["aria-describedby"]}
    />
  );
}
