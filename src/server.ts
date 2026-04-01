import { app } from "./backendApp";

const PORT = Number(process.env.PORT || 3001);

app.listen(PORT, () => {
  console.log(`VoltOS backend running on port ${PORT}`);
});
