import React from "react";
import { Box, Text } from "ink";
import { authorColor } from "../theme.js";
import type { PermissionPrompt } from "../use-room.js";

export function PermissionCard({ prompt }: { prompt: PermissionPrompt }) {
  return (
    <Box borderStyle="double" borderColor="yellow" flexDirection="column" paddingX={1}>
      <Text>
        <Text bold color="yellow">
          ЗАПРОС{" "}
        </Text>
        <Text bold color={authorColor(prompt.agent)}>
          @{prompt.agent}
        </Text>
        <Text> · {prompt.request.action}</Text>
      </Text>
      <Text dimColor>{prompt.request.preview}</Text>
      <Text>
        <Text color="green">[i]</Text> разово <Text color="green">[o]</Text> похожие до выхода{" "}
        <Text color="red">[r]</Text> нет
      </Text>
    </Box>
  );
}
