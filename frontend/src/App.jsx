import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import Intake from "./pages/Intake";
import Result from "./pages/Result";
import { warmBackend } from "./lib/backendTriage";

export default function App() {
  // Ping the backend as soon as the app loads so the Render server wakes from
  // its cold-start sleep before the user reaches the submit button.
  useEffect(() => {
    warmBackend();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/intake" element={<Intake />} />
        <Route path="/result" element={<Result />} />
      </Routes>
    </BrowserRouter>
  );
}
