import * as React from "react";

interface TableRendererProps {
  children: React.ReactNode;
}

export function TableRenderer({ children }: TableRendererProps) {
  return (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-border-default">
      <table className="w-full border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  );
}
