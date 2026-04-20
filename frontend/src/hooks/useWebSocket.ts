import { useEffect, useCallback, useRef } from 'react';
import { useWorkflowStore } from '../store/workflow';

interface WebSocketMessage {
  type: 'event' | 'error' | 'connected';
  channel?: string;
  data?: Record<string, unknown>;
  message?: string;
}

export const useWebSocket = (workflowId: string | null) => {
  const wsRef = useRef<WebSocket | null>(null);
  const { addEvent, updateWorkflowState, setWorkflowStatus } = useWorkflowStore();

  const connect = useCallback(() => {
    if (!workflowId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/events`;

    try {
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        console.log('WebSocket connected');
        // Subscribe to workflow events
        wsRef.current?.send(
          JSON.stringify({
            type: 'subscribe',
            channel: `workflow:${workflowId}`,
          })
        );
      };

      wsRef.current.onmessage = (event: MessageEvent) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);

          if (message.type === 'event' && message.data) {
            const eventData = message.data as Record<string, unknown>;
            addEvent(workflowId, eventData);

            // Update workflow state based on event type
            const eventType = eventData.event_type as string;

            if (eventType === 'workflow.started') {
              setWorkflowStatus(workflowId, 'running');
            } else if (eventType === 'workflow.completed') {
              setWorkflowStatus(workflowId, 'completed');
            } else if (eventType === 'workflow.failed') {
              setWorkflowStatus(workflowId, 'failed');
            } else if (eventType === 'blocker.analyzed') {
              updateWorkflowState(workflowId, {
                blocker_analysis: eventData.data as Record<string, unknown>,
              });
            } else if (eventType === 'outreach.generated') {
              updateWorkflowState(workflowId, {
                outreach_message: eventData.data as Record<string, unknown>,
              });
            } else if (eventType === 'compliance.checked') {
              updateWorkflowState(workflowId, {
                compliance_result: eventData.data as Record<string, unknown>,
              });
            } else if (eventType === 'timing.calculated') {
              updateWorkflowState(workflowId, {
                timing_recommendation: eventData.data as Record<string, unknown>,
              });
            }
          }
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

      wsRef.current.onclose = () => {
        console.log('WebSocket disconnected');
      };
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
    }
  }, [workflowId, addEvent, updateWorkflowState, setWorkflowStatus]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  return { isConnected: wsRef.current?.readyState === WebSocket.OPEN };
};
