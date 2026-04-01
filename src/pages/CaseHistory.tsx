import React, { useEffect, useState } from "react";
import { getCases, deleteCase } from "../services/storage/caseHistory";

export default function CaseHistory() {
  const [cases, setCases] = useState<any[]>([]);

  useEffect(() => {
    setCases(getCases());
  }, []);

  function handleDelete(id: number) {
    deleteCase(id);
    setCases(getCases());
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Case History</h1>

      <div className="space-y-4">
        {cases.map((c) => (
          <div
            key={c.id}
            className="p-4 rounded-xl border bg-white shadow-sm"
          >
            <div className="flex justify-between">
              <div>
                <p className="font-semibold">{c.model}</p>
                <p className="text-sm text-gray-500">{c.timestamp}</p>
              </div>
              <button
                onClick={() => handleDelete(c.id)}
                className="text-red-500 text-sm"
              >
                Delete
              </button>
            </div>

            <div className="mt-3 text-sm">
              <p><b>Section:</b> {c.section}</p>
              <p><b>Confidence:</b> {c.confidence}%</p>
              <p><b>Current:</b> {c.current}</p>
              <p><b>Symptom:</b> {c.symptom}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}