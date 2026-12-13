"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      toastOptions={{
        style: {
          background: "#ffffff",
          color: "#0a0a0a",
          border: "1px solid #0a0a0a",
          borderRadius: "0px",
          fontSize: "13px",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
