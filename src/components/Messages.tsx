import { useState, useRef, useEffect } from 'react';
import { Send, Star, MoreHorizontal, MessageSquare } from 'lucide-react';
import { Conversation, Message, FriendNode, MessageType } from '../types/galaxy';

interface MessagesProps {
  conversations: Conversation[];
  messages: Message[];
  selectedConversationId: string | null;
  selectedFriend: FriendNode | null;
  onSendMessage: (type: MessageType, content: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  isMessagesOpen: boolean;
  onClose: () => void;
}

export function Messages({
  conversations,
  messages,
  selectedConversationId,
  selectedFriend,
  onSendMessage,
  onSelectConversation,
  onDeleteConversation,
  isMessagesOpen,
  onClose,
}: MessagesProps) {
  const [newMessage, setNewMessage] = useState('');
  const [messageType, setMessageType] = useState<MessageType>('text');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isMessagesOpen) {
      inputRef.current?.focus();
    }
  }, [isMessagesOpen]);

  const handleSend = () => {
    if (!newMessage.trim()) return;
    onSendMessage(messageType, newMessage);
    setNewMessage('');
    setMessageType('text');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const selectedConv = conversations.find(c => c.id === selectedConversationId);
  const selectedMessages = messages.filter(m => m.conversationId === selectedConversationId);

  // If no conversation selected but we have a friend, auto-select
  useEffect(() => {
    if (!selectedConversationId && selectedFriend) {
      const conv = conversations.find(c => c.participants.includes(selectedFriend.id));
      if (conv) {
        onSelectConversation(conv.id);
      }
    }
  }, [selectedFriend, selectedConversationId, conversations, onSelectConversation]);

  if (!isMessagesOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm">
      <div className="relative flex flex-col h-full max-w-2xl mx-auto">
        {/* Header */}
        <header className="flex items-center justify-between p-4 border-b border-white/15 bg-slate-900/50">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/10 transition"
            >
              <Star className="h-5 w-5 text-slate-300" />
            </button>
            <h2 className="text-lg font-semibold text-white">
              {selectedFriend?.name || 'Messages'}
            </h2>
          </div>
          <button
            onClick={() => selectedConv && onDeleteConversation(selectedConv.id)}
            className="p-2 rounded-lg hover:bg-red-500/20 transition text-red-300"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </header>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {selectedMessages.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No messages yet. Start a conversation!</p>
            </div>
          ) : (
            selectedMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.senderId === selectedFriend?.id ? 'self' : 'other'
                }`}
              >
                <div className={`flex-1 ${
                  msg.senderId === selectedFriend?.id
                    ? 'bg-sky-500/20 border border-sky-400/30'
                    : 'bg-white/10 border border-white/15'
                } rounded-2xl p-3`}>
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-slate-400">
                      {msg.senderName}
                    </span>
                    <div className="text-sm text-slate-100">
                      {msg.content}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <div className="p-4 border-t border-white/15">
          <div className="flex items-center gap-2">
            <select
              value={messageType}
              onChange={(e) => setMessageType(e.target.value as MessageType)}
              className="p-2 rounded-lg bg-white/10 text-slate-200 border border-white/15 text-sm"
            >
              <option value="text">Text</option>
              <option value="voice">Voice</option>
              <option value="photo">Photo</option>
              <option value="reaction">Reaction</option>
            </select>

            <input
              ref={inputRef}
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="flex-1 py-2 px-3 rounded-lg bg-white/10 text-slate-100 border border-white/15 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />

            <button
              onClick={handleSend}
              disabled={!newMessage.trim()}
              className="p-2 rounded-lg bg-sky-500 text-white hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}