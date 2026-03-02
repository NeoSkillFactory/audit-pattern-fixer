// Template: Wrap code in try/catch with process.exit(1)
// Usage: Replace ${code} with the original code block

try {
  ${code}
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
}
