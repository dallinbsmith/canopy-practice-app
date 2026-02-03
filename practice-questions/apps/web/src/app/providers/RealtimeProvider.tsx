import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useWebSocket } from '@/infrastructure/realtime/useWebSocket';
import { useToast } from './ToastProvider';

interface RealtimeContextType {
  isConnected: boolean;
  onlineUsers: string[];
  subscribe: (type: string, handler: (message: any) => void) => () => void;
}

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const useRealtime = () => {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error('useRealtime must be used within RealtimeProvider');
  }
  return context;
};

export const RealtimeProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const { success, info } = useToast();
  const { isConnected, onlineUsers, subscribe } = useWebSocket();

  useEffect(() => {
    const unsubscribeTask = subscribe('task_updated', (message) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    });

    const unsubscribeDocument = subscribe('document_updated', (message) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    });

    const unsubscribeInvoice = subscribe('invoice_updated', (message) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    });

    const unsubscribeNotification = subscribe('notification', (message) => {
      const notification = message.payload;
      info(notification.title, notification.message);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });

    const unsubscribeEvent = subscribe('event', (message) => {
      const { eventType, ...data } = message.payload;

      switch (eventType) {
        case 'task.completed':
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          break;
        case 'invoice.paid':
          queryClient.invalidateQueries({ queryKey: ['invoices'] });
          queryClient.invalidateQueries({ queryKey: ['ar-summary'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          success('Payment Received', `Invoice ${data.invoiceNumber} has been paid`);
          break;
        case 'document.uploaded':
          queryClient.invalidateQueries({ queryKey: ['documents'] });
          break;
      }
    });

    return () => {
      unsubscribeTask();
      unsubscribeDocument();
      unsubscribeInvoice();
      unsubscribeNotification();
      unsubscribeEvent();
    };
  }, [subscribe, queryClient, success, info]);

  return (
    <RealtimeContext.Provider value={{ isConnected, onlineUsers, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
};
