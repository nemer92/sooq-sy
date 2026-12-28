import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "./lib/supabase";
import {
  ArrowRight,
  Send,
  ShieldAlert,
  Ban,
  MessageCircle,
  ArrowLeft,
  UserRound,
  Clock3,
  X,
  Users,
  ShieldCheck,
  MessagesSquare,
} from "lucide-react";

type Message = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  is_read: boolean;
  delivered_at: string | null;
};

type PublicChatMessage = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  is_verified?: boolean;
  is_general_admin?: boolean;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
  } | null;
};

async function loadPublicChatBadges(userIds: string[]) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];

  const results = await Promise.all(
    uniqueIds.map(async (userId) => {
      const [verificationResult, adminResult] = await Promise.all([
        supabase.rpc("get_public_verification_status", {
          p_user_id: userId,
        }),
        supabase.rpc("is_admin_profile", {
          p_user_id: userId,
        }),
      ]);

      if (verificationResult.error) {
        console.error(
          "تعذر التحقق من شارة التوثيق:",
          verificationResult.error
        );
      }

      if (adminResult.error) {
        console.error(
          "تعذر التحقق من صلاحية الأدمن:",
          adminResult.error
        );
      }

      return [
        userId,
        {
          is_verified:
            !verificationResult.error &&
            Boolean(verificationResult.data),
          is_general_admin:
            !adminResult.error && adminResult.data === true,
        },
      ] as const;
    })
  );

  return new Map(results);
}

export default function Messages() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [messageText, setMessageText] = useState("");
  const [conversation, setConversation] = useState<any>(null);
  const [otherUser, setOtherUser] = useState<any>(null);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedMe, setBlockedMe] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // تبويبات المحادثات
  const [activeTab, setActiveTab] = useState<"private" | "public">("private");

  // بيانات المحادثة العامة
  const [publicMessages, setPublicMessages] = useState<PublicChatMessage[]>([]);
  const [publicMessageText, setPublicMessageText] = useState("");
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicSending, setPublicSending] = useState(false);

  // مراجع التمرير
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingSubscribedRef = useRef(false);
  const lastTypingSentRef = useRef(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const otherTypingTimerRef = useRef<number | null>(null);
  const publicMessagesEndRef = useRef<HTMLDivElement | null>(null);

  // تحميل رسائل المحادثة العامة وبيانات أصحابها
  async function loadPublicMessages() {
    setPublicLoading(true);

    try {
      const { data: messagesData, error: messagesError } = await supabase
        .from("public_chat_messages")
        .select("id, user_id, body, created_at")
        .order("created_at", { ascending: true })
        .limit(200);

      if (messagesError) throw messagesError;

      const userIds = [
        ...new Set((messagesData || []).map((message) => message.user_id)),
      ];

      const { data: profilesData, error: profilesError } = userIds.length
        ? await supabase
            .from("profiles")
            .select("id, display_name, avatar_url")
            .in("id", userIds)
        : { data: [], error: null };

      if (profilesError) throw profilesError;

      const badgesByUserId = await loadPublicChatBadges(userIds);

      const enrichedMessages: PublicChatMessage[] = (messagesData || []).map(
        (message) => ({
          ...message,
          profile:
            profilesData?.find((profile) => profile.id === message.user_id) ||
            null,
          ...badgesByUserId.get(message.user_id),
        })
      );

      setPublicMessages(enrichedMessages);
    } catch (err) {
      console.error("خطأ تحميل المحادثة العامة:", err);
      alert("تعذر تحميل المحادثة العامة. حاول مرة أخرى.");
    } finally {
      setPublicLoading(false);
    }
  }

  // إرسال رسالة عامة
  async function sendPublicMessage(e: React.FormEvent) {
    e.preventDefault();

    const body = publicMessageText.trim();

    if (!body || !userId || publicSending) return;

    if (body.length > 1000) {
      alert("الرسالة طويلة جداً. الحد الأقصى 1000 حرف.");
      return;
    }

    setPublicSending(true);

    try {
      const { data, error } = await supabase
        .from("public_chat_messages")
        .insert({
          user_id: userId,
          body,
        })
        .select("id, user_id, body, created_at")
        .single();

      if (error) throw error;

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) {
        console.error("تعذر تحميل بيانات صاحب الرسالة:", profileError);
      }

      const badgesByUserId = await loadPublicChatBadges([userId]);

      const newMessage: PublicChatMessage = {
        ...data,
        profile: profileData || null,
        ...badgesByUserId.get(userId),
      };

      setPublicMessages((previous) => {
        if (previous.some((message) => message.id === newMessage.id)) {
          return previous;
        }

        return [...previous, newMessage];
      });

      setPublicMessageText("");
    } catch (err) {
      console.error("خطأ إرسال الرسالة العامة:", err);
      alert("تعذر إرسال الرسالة. حاول مرة أخرى.");
    } finally {
      setPublicSending(false);
    }
  }

  // تحميل بيانات المستخدم والمحادثات
  useEffect(() => {
    let isMounted = true;

    async function loadConversation() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        if (!user) {
          navigate("/auth");
          return;
        }

        if (!isMounted) return;

        setUserId(user.id);

        // تحميل قائمة المحادثات (صفحة القائمة، أو الشريط الجانبي على الكمبيوتر)
        const loadList = async () => {
          const { data: conversationsData, error: conversationsError } =
            await supabase
              .from("conversations")
              .select("id, buyer_id, seller_id, ad_id, created_at")
              .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
              .order("created_at", { ascending: false });

          if (conversationsError) throw conversationsError;

          const conversationIds = (conversationsData || []).map(
            (item) => item.id
          );

          const adIds = [
            ...new Set((conversationsData || []).map((item) => item.ad_id)),
          ];

          const participantIds = [
            ...new Set(
              (conversationsData || []).flatMap((item) => [
                item.buyer_id,
                item.seller_id,
              ])
            ),
          ];

          const [
            profilesResult,
            adsResult,
            messagesResult,
            unreadMessagesResult,
          ] = await Promise.all([
            participantIds.length
              ? supabase
                  .from("profiles")
                  .select("id, display_name, avatar_url")
                  .in("id", participantIds)
              : Promise.resolve({ data: [], error: null }),

            adIds.length
              ? supabase.from("ads").select("id, title").in("id", adIds)
              : Promise.resolve({ data: [], error: null }),

            conversationIds.length
              ? supabase
                  .from("messages")
                  .select("conversation_id, body, created_at")
                  .in("conversation_id", conversationIds)
                  .order("created_at", { ascending: false })
              : Promise.resolve({ data: [], error: null }),

            conversationIds.length
              ? supabase
                  .from("messages")
                  .select("conversation_id")
                  .in("conversation_id", conversationIds)
                  .eq("is_read", false)
                  .neq("sender_id", user.id)
              : Promise.resolve({ data: [], error: null }),
          ]);

          if (profilesResult.error) throw profilesResult.error;
          if (adsResult.error) throw adsResult.error;
          if (messagesResult.error) throw messagesResult.error;
          if (unreadMessagesResult.error) throw unreadMessagesResult.error;

          const enrichedConversations = (conversationsData || []).map(
            (item) => {
              const otherUserId =
                item.buyer_id === user.id ? item.seller_id : item.buyer_id;

              const unreadCount = (unreadMessagesResult.data || []).filter(
                (message) => message.conversation_id === item.id
              ).length;

              return {
                ...item,
                other_user: profilesResult.data?.find(
                  (profile) => profile.id === otherUserId
                ),
                ad_title: adsResult.data?.find(
                  (ad) => ad.id === item.ad_id
                )?.title,
                last_message: messagesResult.data?.find(
                  (message) => message.conversation_id === item.id
                ),
                unread_count: unreadCount,
              };
            }
          );

          if (isMounted) {
            setConversations(enrichedConversations);
          }
        };

        if (!id) {
          await loadList();
          return;
        }

        // على الكمبيوتر: قائمة المحادثات تظهر بجانب المحادثة
        if (window.matchMedia?.("(min-width: 768px)").matches) {
          void loadList().catch((listError) =>
            console.error("Conversation list error:", listError)
          );
        }

        // صفحة محادثة خاصة
        const { data: conversationData, error: conversationError } =
          await supabase
            .from("conversations")
            .select("id, buyer_id, seller_id, ad_id")
            .eq("id", id)
            .maybeSingle();

        if (conversationError) throw conversationError;

        if (!conversationData) {
          if (isMounted) {
            setError("المحادثة غير موجودة أو لا يمكنك الوصول إليها.");
          }
          return;
        }

        if (!isMounted) return;

        setConversation(conversationData);

        const otherUserId =
          conversationData.buyer_id === user.id
            ? conversationData.seller_id
            : conversationData.buyer_id;

        const [profileResult, myBlockResult, theirBlockResult] =
          await Promise.all([
            supabase
              .from("profiles")
              .select("id, display_name, avatar_url")
              .eq("id", otherUserId)
              .single(),

            supabase
              .from("user_blocks")
              .select("id")
              .eq("blocker_id", user.id)
              .eq("blocked_id", otherUserId)
              .maybeSingle(),

            supabase
              .from("user_blocks")
              .select("id")
              .eq("blocker_id", otherUserId)
              .eq("blocked_id", user.id)
              .maybeSingle(),
          ]);

        if (profileResult.error) throw profileResult.error;
        if (myBlockResult.error) throw myBlockResult.error;
        if (theirBlockResult.error) throw theirBlockResult.error;

        if (!isMounted) return;

        setOtherUser(profileResult.data);
        setBlockedByMe(!!myBlockResult.data);
        setBlockedMe(!!theirBlockResult.data);

        const { data: messagesData, error: messagesError } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", id)
          .order("created_at", { ascending: true });

        if (messagesError) throw messagesError;

        if (isMounted) {
          setMessages(messagesData || []);
        }
      } catch (err) {
        console.error("خطأ تحميل المحادثة:", err);

        if (isMounted) {
          setError("تعذر تحميل المحادثة.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadConversation();

    return () => {
      isMounted = false;
    };
  }, [id, navigate]);

  // تمرير المحادثات الخاصة لآخر رسالة
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, id]);

  // تمرير المحادثة العامة لآخر رسالة
  useEffect(() => {
    if (activeTab !== "public") return;

    publicMessagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [publicMessages, activeTab]);

  // تحميل المحادثة العامة عند فتح تبويبها
  useEffect(() => {
    if (id || !userId || activeTab !== "public") return;

    loadPublicMessages();
  }, [id, userId, activeTab]);

  // استقبال الرسائل العامة مباشرة عبر Realtime
  useEffect(() => {
    if (id || !userId || activeTab !== "public") return;

    const channel = supabase
      .channel("public-chat-room")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "public_chat_messages",
        },
        async (payload) => {
          const incoming = payload.new as {
            id: string;
            user_id: string;
            body: string;
            created_at: string;
          };

          // منع إضافة الرسالة مرتين
          setPublicMessages((previous) => {
            if (previous.some((message) => message.id === incoming.id)) {
              return previous;
            }

            return [
              ...previous,
              {
                ...incoming,
                profile: null,
              },
            ];
          });

          // تحميل بيانات صاحب الرسالة
          const { data: profileData, error: profileError } = await supabase
            .from("profiles")
            .select("id, display_name, avatar_url")
            .eq("id", incoming.user_id)
            .maybeSingle();

          if (profileError) {
            console.error("تعذر تحميل بيانات صاحب الرسالة:", profileError);
            return;
          }

          const badgesByUserId = await loadPublicChatBadges([
            incoming.user_id,
          ]);

          setPublicMessages((previous) =>
            previous.map((message) =>
              message.id === incoming.id
                ? {
                    ...message,
                    profile: profileData || null,
                    ...badgesByUserId.get(incoming.user_id),
                  }
                : message
            )
          );
        }
      )
      .subscribe((status, err) => {
        console.log("Public chat realtime status:", status);

        if (err) {
          console.error("Public chat realtime error:", err);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, userId, activeTab]);

  // مؤشر "جاري الكتابة" عبر قناة Broadcast خفيفة
  useEffect(() => {
    if (!id || !userId) return;

    setOtherTyping(false);
    typingSubscribedRef.current = false;

    const channel = supabase.channel(`typing-${id}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (!payload || payload.user_id === userId) return;

        if (otherTypingTimerRef.current) {
          window.clearTimeout(otherTypingTimerRef.current);
        }

        if (payload.typing) {
          setOtherTyping(true);

          // إخفاء تلقائي إذا انقطع الإرسال (مثلاً أُغلق التطبيق عنده)
          otherTypingTimerRef.current = window.setTimeout(
            () => setOtherTyping(false),
            4500
          );
        } else {
          setOtherTyping(false);
        }
      })
      .subscribe((status) => {
        typingSubscribedRef.current = status === "SUBSCRIBED";
      });

    typingChannelRef.current = channel;

    return () => {
      typingSubscribedRef.current = false;
      typingChannelRef.current = null;

      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
      if (otherTypingTimerRef.current) window.clearTimeout(otherTypingTimerRef.current);

      setOtherTyping(false);
      void supabase.removeChannel(channel);
    };
  }, [id, userId]);

  function sendTyping(typing: boolean) {
    if (!typingChannelRef.current || !typingSubscribedRef.current || !userId) return;

    void typingChannelRef.current.send({
      type: "broadcast",
      event: "typing",
      payload: { user_id: userId, typing },
    });
  }

  function handleTypingInput(value: string) {
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);

    if (!value.trim()) {
      lastTypingSentRef.current = 0;
      sendTyping(false);
      return;
    }

    const now = Date.now();

    if (now - lastTypingSentRef.current > 2500) {
      lastTypingSentRef.current = now;
      sendTyping(true);
    }

    // نرسل "توقف" إذا سكت عن الكتابة 3 ثوانٍ
    typingStopTimerRef.current = window.setTimeout(() => {
      lastTypingSentRef.current = 0;
      sendTyping(false);
    }, 3000);
  }

  // عند وصول رسالة من الطرف الآخر يختفي المؤشر
  useEffect(() => {
    const last = messages[messages.length - 1];

    if (last && last.sender_id !== userId) setOtherTyping(false);
  }, [messages, userId]);

  // نبقي آخر المحادثة ظاهراً عند ظهور المؤشر
  useEffect(() => {
    if (otherTyping) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [otherTyping]);

  // استقبال الرسائل الخاصة وتحديث حالة القراءة
  useEffect(() => {
    if (!id || !userId) return;

    const channel = supabase
      .channel(`conversation-${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        async (payload) => {
          const incomingMessage = payload.new as Message;

          setMessages((previous) => {
            if (
              previous.some((message) => message.id === incomingMessage.id)
            ) {
              return previous;
            }

            return [...previous, incomingMessage];
          });

          if (incomingMessage.sender_id !== userId) {
            const { error: readError } = await supabase.rpc(
              "mark_conversation_messages_read",
              { p_conversation_id: id }
            );

            if (readError) {
              console.error("خطأ تحديث قراءة الرسالة:", readError);
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const updatedMessage = payload.new as Message;

          setMessages((previous) =>
            previous.map((message) =>
              message.id === updatedMessage.id
                ? { ...message, ...updatedMessage }
                : message
            )
          );
        }
      )
      .subscribe(async (status, err) => {
        console.log("Messages realtime status:", status);

        if (status === "SUBSCRIBED") {
          const { error: readError } = await supabase.rpc(
            "mark_conversation_messages_read",
            { p_conversation_id: id }
          );

          if (readError) {
            console.error("Read status update failed:", readError);
          } else {
            console.log("Conversation messages marked as read.");
          }
        }

        if (err) {
          console.error("Messages realtime error:", err);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, userId]);

  // حظر المستخدم أو إلغاء الحظر
  async function toggleBlock() {
    if (!otherUser || !userId || blocking) return;

    const action = blockedByMe ? "إلغاء الحظر" : "حظر هذا المستخدم";

    const confirmed = await window.sooqConfirm(
      `هل أنت متأكد من ${action}؟`
    );

    if (!confirmed) return;

    setBlocking(true);

    try {
      if (blockedByMe) {
        const { error } = await supabase
          .from("user_blocks")
          .delete()
          .eq("blocker_id", userId)
          .eq("blocked_id", otherUser.id);

        if (error) throw error;

        setBlockedByMe(false);
        alert("تم إلغاء الحظر بنجاح.");
      } else {
        const { error } = await supabase.from("user_blocks").insert({
          blocker_id: userId,
          blocked_id: otherUser.id,
        });

        if (error) throw error;

        setBlockedByMe(true);
        alert("تم حظر المستخدم بنجاح.");
      }
    } catch (err) {
      console.error("خطأ في الحظر:", err);
      alert("تعذر تنفيذ العملية. حاول مرة أخرى.");
    } finally {
      setBlocking(false);
    }
  }

  // إرسال بلاغ
  async function submitReport(e: React.FormEvent) {
    e.preventDefault();

    if (
      !conversation ||
      !otherUser ||
      !userId ||
      !reportReason ||
      reporting
    ) {
      return;
    }

    setReporting(true);

    try {
      const { error } = await supabase.from("user_reports").insert({
        reporter_id: userId,
        reported_user_id: otherUser.id,
        conversation_id: conversation.id,
        reason: reportReason,
        details: reportDetails.trim() || null,
      });

      if (error) throw error;

      setShowReport(false);
      setReportReason("");
      setReportDetails("");

      alert(
        "تم إرسال البلاغ إلى الإدارة بنجاح. شكراً لمساعدتنا في حماية المستخدمين."
      );
    } catch (err) {
      console.error("خطأ إرسال البلاغ:", err);
      alert("تعذر إرسال البلاغ. حاول مرة أخرى.");
    } finally {
      setReporting(false);
    }
  }

  // إرسال رسالة خاصة
  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();

    const body = messageText.trim();

    if (!body || !conversation || sending) return;

    if (blockedByMe || blockedMe) {
      alert(
        blockedMe
          ? "قام هذا المستخدم بحظرك، لا يمكنك مراسلته."
          : "لقد حظرت هذا المستخدم، لا يمكنك مراسلته."
      );
      return;
    }

    setSending(true);

    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    lastTypingSentRef.current = 0;
    sendTyping(false);

    try {
      const { data, error: sendError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversation.id,
          sender_id: userId,
          body,
        })
        .select()
        .single();

      if (sendError) throw sendError;

      setMessages((previous) => {
        if (previous.some((message) => message.id === data.id)) {
          return previous;
        }

        return [...previous, data];
      });

      setMessageText("");
    } catch (err) {
      console.error("خطأ إرسال الرسالة:", err);
      alert("تعذر إرسال الرسالة. حاول مرة أخرى.");
    } finally {
      setSending(false);
    }
  }

  const formatMessageDate = (date: string) =>
    new Date(date).toLocaleString("ar-SY", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  // شاشة التحميل
  if (loading) {
    return (
      <main
        dir="rtl"
        className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-emerald-50/60 to-slate-50 p-6 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-6"
      >
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl border border-white bg-white px-10 py-10 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50">
            <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-emerald-100 border-t-emerald-600" />
          </div>

          <div className="text-center">
            <p className="font-black text-slate-800">
              جارٍ تحميل المحادثات
            </p>
            <p className="mt-1 text-xs text-slate-400">
              لحظات ونكون معك
            </p>
          </div>
        </div>
      </main>
    );
  }

  // شاشة الخطأ
  if (error) {
    return (
      <main
        dir="rtl"
        className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-emerald-50/60 to-slate-50 p-6 pb-[calc(7rem+env(safe-area-inset-bottom))] text-center md:pb-6"
      >
        <div className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-500">
            <MessageCircle size={30} />
          </div>

          <h2 className="mb-2 text-lg font-black text-slate-800">
            تعذر فتح المحادثة
          </h2>

          <p className="mb-7 text-sm leading-7 text-slate-500">{error}</p>

          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
          >
            العودة للرئيسية
            <ArrowLeft size={18} />
          </Link>
        </div>
      </main>
    );
  }

  // قائمة المحادثات والتبويبات
  if (!id) {
    const unreadTotal = conversations.reduce(
      (total, item) => total + (item.unread_count || 0),
      0
    );

    return (
      <main
        dir="rtl"
        className={`${
          activeTab === "public"
            ? "box-border flex h-dvh min-h-0 flex-col overflow-hidden"
            : "min-h-dvh"
        } bg-gradient-to-b from-emerald-50/40 via-slate-50 to-slate-50 px-1.5 py-1.5 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:px-3 sm:py-2 md:pb-0`}
      >
        <div
          className={`mx-auto w-full max-w-7xl ${
            activeTab === "public"
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : ""
          }`}
        >
          {/* بطاقة عنوان الصفحة */}
          <header
            className={`relative shrink-0 overflow-hidden bg-gradient-to-l from-emerald-700 via-emerald-600 to-teal-600 text-white shadow-[0_8px_24px_rgba(5,150,105,0.14)] ${
              activeTab === "public"
                ? "mb-1.5 rounded-xl p-2 sm:mb-2 sm:rounded-2xl sm:p-2.5"
                : "mb-3 rounded-2xl p-4 sm:mb-4 sm:p-5"
            }`}
          >
            <div className="pointer-events-none absolute -left-10 -top-14 h-44 w-44 rounded-full border-[24px] border-white/5" />
            <div className="pointer-events-none absolute -bottom-16 right-1/3 h-44 w-44 rounded-full bg-white/5 blur-2xl" />

            <div className="relative flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className={`inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 font-bold text-emerald-50 backdrop-blur-sm ${activeTab === "public" ? "mb-0.5 gap-1 px-1.5 py-0.5 text-[8px]" : "mb-2 px-2.5 py-1 text-[10px]"}`}>
                  <MessagesSquare size={12} />
                  مركز التواصل في Sooq.Sy
                </div>

                <h1 className={`font-black tracking-tight ${activeTab === "public" ? "text-base sm:text-lg" : "text-xl sm:text-2xl"}`}>
                  رسائلي
                </h1>

                {activeTab === "private" && (
                  <p className="mt-2 max-w-md text-xs leading-6 text-emerald-50/90 sm:text-sm">
                    تابع محادثاتك وتواصل بسهولة مع البائعين والمشترين من مكان واحد.
                  </p>
                )}
              </div>

              <div className={`${activeTab === "public" ? "hidden" : "hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-inner sm:flex"}`}>
                <MessagesSquare size={27} strokeWidth={1.6} />
              </div>
            </div>

            <div className={`relative flex flex-wrap items-center gap-2 ${activeTab === "public" ? "mt-1.5" : "mt-3"}`}>
              {activeTab === "private" && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  <MessageCircle size={14} />
                  {conversations.length} محادثة
                </div>
              )}

              {unreadTotal > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  <span className="h-2 w-2 rounded-full bg-amber-300" />
                  {unreadTotal} رسالة غير مقروءة
                </div>
              )}


            </div>
          </header>

          {/* التبويبات */}
          <div className="mb-1.5 grid shrink-0 grid-cols-2 gap-1 rounded-lg border border-slate-200/80 bg-white/90 p-1 shadow-[0_2px_8px_rgba(15,23,42,0.03)] sm:mb-2">
            <button
              type="button"
              onClick={() => setActiveTab("private")}
              className={`flex min-h-9 items-center justify-center gap-1 rounded-md px-1.5 text-[11px] font-bold transition ${
                activeTab === "private"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
              }`}
            >
              <MessagesSquare size={14} />
              المحادثات الخاصة
              {unreadTotal > 0 && (
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-black ${
                    activeTab === "private"
                      ? "bg-white/20 text-white"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {unreadTotal}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("public")}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition ${
                activeTab === "public"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
              }`}
            >
              <Users size={14} />
              المحادثة العامة
            </button>
          </div>

          {/* تبويب المحادثات الخاصة */}
          {activeTab === "private" && (
            <>
              {conversations.length === 0 ? (
                <div className="rounded-3xl border border-white bg-white px-6 py-16 text-center shadow-[0_12px_40px_rgba(15,23,42,0.05)]">
                  <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600">
                    <MessagesSquare size={36} strokeWidth={1.7} />
                  </div>

                  <h2 className="text-lg font-black text-slate-800">
                    لا توجد محادثات حتى الآن
                  </h2>

                  <p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-slate-500">
                    عندما تتواصل مع أحد البائعين ستظهر محادثاتك هنا، ويمكنك متابعة جميع رسائلك من مكان واحد.
                  </p>

                  <Link
                    to="/"
                    className="mt-7 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    تصفح الإعلانات
                    <ArrowLeft size={17} />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
                  {conversations.map((item) => (
                    <Link
                      key={item.id}
                      to={`/messages/${item.id}`}
                      className="group block rounded-2xl border border-slate-100/90 bg-white p-3.5 shadow-[0_3px_14px_rgba(15,23,42,0.035)] transition duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_10px_28px_rgba(15,23,42,0.07)] sm:p-5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <img
                            src={
                              item.other_user?.avatar_url ||
                              "/default-avatar.png"
                            }
                            alt=""
                            className="h-14 w-14 rounded-2xl border border-slate-100 bg-slate-50 object-cover sm:h-16 sm:w-16"
                          />

                          <span className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500">
                            <MessageCircle size={10} className="text-white" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-black text-slate-800 transition group-hover:text-emerald-700">
                              {item.other_user?.display_name || "مستخدم"}
                            </p>

                            {item.unread_count > 0 && (
                              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-black text-white shadow-sm">
                                {item.unread_count}
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-xs font-semibold text-slate-400">
                            {item.ad_title || "إعلان محذوف"}
                          </p>

                          {item.last_message && (
                            <p className="mt-2 truncate text-sm text-slate-600">
                              {item.last_message.body}
                            </p>
                          )}

                          {!item.last_message && (
                            <p className="mt-2 text-xs text-slate-400">
                              لا توجد رسائل بعد
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-3">
                          <span className="text-[10px] font-medium text-slate-400">
                            {new Date(
                              item.last_message?.created_at || item.created_at
                            ).toLocaleDateString("ar-SY")}
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 transition group-hover:bg-emerald-600 group-hover:text-white">
                            <ArrowLeft size={16} />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}

          {/* تبويب المحادثة العامة */}
          {activeTab === "public" && (
            <section className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_3px_14px_rgba(15,23,42,0.04)] sm:rounded-2xl">
              <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-white px-2.5 py-1.5 sm:px-3">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Users size={15} />
                  </div>

                  <div className="min-w-0">
                    <h2 className="text-[11px] font-extrabold text-slate-800 sm:text-xs">
                      المحادثة العامة
                    </h2>
                  </div>
                </div>

                <span className="flex shrink-0 items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50/70 px-1.5 py-0.5 text-[8px] font-bold text-emerald-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  مباشرة
                </span>
              </div>

              {/* مساحة الرسائل العامة - التمرير داخلها فقط */}
              <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-[#f8faf9] px-2 py-2 sm:px-3 sm:py-3">
                {publicLoading ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                    <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-emerald-100 border-t-emerald-600" />
                    <p className="text-sm font-bold text-slate-500">
                      جارٍ تحميل المحادثة العامة...
                    </p>
                  </div>
                ) : publicMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                    <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600">
                      <MessagesSquare size={36} strokeWidth={1.7} />
                    </div>

                    <h3 className="font-black text-slate-800">
                      المحادثة العامة بانتظارك
                    </h3>

                    <p className="mt-2 max-w-xs text-sm leading-7 text-slate-500">
                      ما في رسائل لسا. ابدأ الحديث وخلّي باقي المستخدمين يشاركوك.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {publicMessages.map((message, index) => {
                      const isMine = message.user_id === userId;
                      const previousMessage = publicMessages[index - 1];

                      const showDate =
                        !previousMessage ||
                        new Date(message.created_at).toDateString() !==
                          new Date(previousMessage.created_at).toDateString();

                      return (
                        <div key={message.id}>
                          {showDate && (
                            <div className="my-3 flex items-center justify-center">
                              <span className="rounded-full border border-slate-100 bg-white px-3 py-1 text-[9px] font-bold text-slate-400 shadow-sm">
                                {new Date(
                                  message.created_at
                                ).toLocaleDateString("ar-SY", {
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                })}
                              </span>
                            </div>
                          )}

                          <div
                            className={`flex items-end gap-2 ${
                              isMine ? "justify-start" : "justify-end"
                            }`}
                          >
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() => navigate(`/user/${message.user_id}`)}
                                aria-label="عرض الملف الشخصي"
                                className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                              >
                                <img
                                  src={message.profile?.avatar_url || "/default-avatar.png"}
                                  alt=""
                                  className="h-8 w-8 rounded-xl border border-slate-100 bg-white object-cover"
                                />
                              </button>
                            )}
                            <div
                              className={`flex max-w-[85%] flex-col ${
                                isMine ? "items-start" : "items-end"
                              }`}
                            >
                              {!isMine && (
                                <div className="mb-1 flex flex-wrap items-center gap-1 px-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate(`/user/${message.user_id}`)
                                    }
                                    className="text-[11px] font-bold text-slate-600 transition hover:text-emerald-700"
                                  >
                                    {message.profile?.display_name || "مستخدم"}
                                  </button>

                                  {message.is_general_admin && (
                                    <span className="admin-gold-label">
                                      <span className="text-sm">♛</span>
                                      الأدمن العام
                                    </span>
                                  )}

                                  {message.is_verified && (
                                    <span
                                      title="حساب موثّق"
                                      className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[9px] font-extrabold text-blue-700"
                                    >
                                      <ShieldCheck size={12} />
                                      موثّق
                                    </span>
                                  )}
                                </div>
                              )}

                              <div
                                className={`rounded-2xl px-3 py-2 shadow-sm ${
                                  isMine
                                    ? "rounded-tr-md bg-gradient-to-br from-emerald-600 to-emerald-700 text-white"
                                    : "rounded-tl-md border border-slate-100 bg-white text-slate-800"
                                }`}
                              >
                                <p className="whitespace-pre-wrap break-words text-[13px] leading-6">
                                  {message.body}
                                </p>
                              </div>

                              <span className="mt-1.5 flex items-center gap-1 px-1 text-[10px] text-slate-400">
                                <Clock3 size={10} />
                                {formatMessageDate(message.created_at)}
                              </span>
                            </div>

                            {isMine && (
                              <img
                                src={
                                  message.profile?.avatar_url ||
                                  "/default-avatar.png"
                                }
                                alt=""
                                className="h-8 w-8 shrink-0 rounded-xl border border-slate-100 bg-white object-cover"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div ref={publicMessagesEndRef} />
              </div>

              {/* صندوق إرسال رسالة عامة - ثابت أسفل المحادثة */}
              <form
                onSubmit={sendPublicMessage}
                className="relative z-10 mt-auto shrink-0 border-t border-slate-100 bg-white p-2 sm:p-2.5"
              >
                <div className="flex items-end gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5 transition focus-within:border-emerald-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-50">
                  <textarea
                    value={publicMessageText}
                    onChange={(e) => setPublicMessageText(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();

                        if (publicMessageText.trim() && !publicSending) {
                          e.currentTarget.form?.requestSubmit();
                        }
                      }
                    }}
                    placeholder="اكتب رسالة للجميع..."
                    rows={1}
                    maxLength={1000}
                    className="max-h-28 min-h-[38px] min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2 text-[13px] leading-5 text-slate-800 outline-none placeholder:text-slate-400"
                  />

                  <button
                    type="submit"
                    disabled={publicSending || !publicMessageText.trim()}
                    className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send size={15} />
                    <span className="hidden sm:inline">
                      {publicSending ? "إرسال..." : "إرسال"}
                    </span>
                  </button>
                </div>

                <p className="mt-1.5 px-1 text-[9px] text-slate-400">
                  الرسائل ظاهرة لجميع المستخدمين المسجلين. اضغط Enter للإرسال، أو
                  Shift + Enter لإضافة سطر جديد.
                </p>
              </form>
            </section>
          )}
        </div>
      </main>
    );
  }

  // واجهة المحادثة الخاصة
  return (
    <div className="md:flex md:h-[calc(100dvh-3.5rem)] md:overflow-hidden">
      {/* قائمة المحادثات (كمبيوتر فقط) */}
      <aside
        dir="rtl"
        className="hidden border-e border-slate-100 bg-white md:flex md:w-[340px] md:shrink-0 md:flex-col lg:w-[380px]"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-4 py-3.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-light text-brand">
            <MessagesSquare size={19} />
          </span>
          <div className="min-w-0">
            <h2 className="border-s-4 border-brand-gold ps-2.5 text-sm font-black text-brand-dark">
              المحادثات الخاصة
            </h2>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2.5">
          {conversations.map((item) => {
            const active = item.id === id;

            return (
              <Link
                key={item.id}
                to={`/messages/${item.id}`}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-2xl border p-2.5 transition-all duration-200 ${
                  active
                    ? "border-brand-border bg-brand-light"
                    : "border-transparent hover:border-slate-100 hover:bg-slate-50"
                }`}
              >
                <img
                  src={item.other_user?.avatar_url || "/default-avatar.png"}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-xl border border-slate-100 bg-slate-50 object-cover"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-black text-slate-800">
                      {item.other_user?.display_name || "مستخدم"}
                    </p>

                    {item.unread_count > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-black text-white">
                        {item.unread_count}
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-400">
                    {item.ad_title || "إعلان محذوف"}
                  </p>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {item.last_message?.body || "لا توجد رسائل بعد"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </aside>

    <main
      dir="rtl"
      className="flex h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] min-h-0 flex-col overflow-hidden bg-brand-bg md:h-full md:min-w-0 md:flex-1"
    >
      {/* رأس الصفحة */}
      <header className="z-10 shrink-0 border-b border-slate-100/80 bg-white shadow-sm md:hidden">
        <div className="mx-auto flex h-[62px] w-full max-w-5xl items-center justify-between px-3 sm:h-[70px] sm:px-6">
          <button
            type="button"
            onClick={() =>
              window.history.state?.idx > 0
                ? navigate(-1)
                : navigate("/messages")
            }
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-bold text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700"
          >
            <ArrowRight size={20} />
            <span className="hidden sm:inline">رجوع</span>
          </button>

          <Link
            to="/"
            className="text-xl font-black tracking-tight text-emerald-700"
          >
            Sooq<span className="text-slate-800">.sy</span>
          </Link>

          <Link
            to="/messages"
            title="قائمة المحادثات"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100"
          >
            <MessagesSquare size={19} />
          </Link>
        </div>
      </header>

      <section className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden px-2.5 py-2.5 sm:px-5 sm:py-4">
        {/* بطاقة معلومات الطرف الآخر */}
        <div className="mb-2.5 shrink-0 rounded-2xl border border-slate-100 bg-white p-3 shadow-[0_3px_14px_rgba(15,23,42,0.035)] sm:mb-4 sm:p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                otherUser?.id && navigate(`/user/${otherUser.id}`)
              }
              className="relative shrink-0 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {otherUser?.avatar_url ? (
                <img
                  src={otherUser.avatar_url}
                  alt=""
                  className="h-12 w-12 rounded-2xl border border-slate-100 bg-slate-50 object-cover sm:h-14 sm:w-14"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 sm:h-14 sm:w-14">
                  <UserRound size={25} />
                </div>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() =>
                  otherUser?.id && navigate(`/user/${otherUser.id}`)
                }
                className="block max-w-full truncate text-right text-base font-black text-slate-900 transition hover:text-emerald-700 sm:text-lg"
              >
                {otherUser?.display_name || "المستخدم"}
              </button>

              {otherTyping ? (
                <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 sm:text-sm">
                  <span>جاري الكتابة</span>
                  <span className="sooq-typing-dots" aria-hidden="true">
                    <span className="sooq-typing-dot" />
                    <span className="sooq-typing-dot" />
                    <span className="sooq-typing-dot" />
                  </span>
                </p>
              ) : (
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 sm:text-sm">
                  <ShieldAlert size={13} className="shrink-0 text-emerald-600" />
                  محادثة خاصة بشأن الإعلان
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setShowReport(true)}
                title="الإبلاغ عن المستخدم"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-600 transition hover:border-amber-200 hover:bg-amber-100 sm:h-10 sm:w-10"
              >
                <ShieldAlert size={18} />
              </button>

              <button
                type="button"
                onClick={toggleBlock}
                disabled={blocking}
                title={blockedByMe ? "إلغاء الحظر" : "حظر المستخدم"}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition disabled:opacity-50 sm:h-10 sm:w-10 ${
                  blockedByMe
                    ? "border-emerald-100 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "border-red-100 bg-red-50 text-red-600 hover:bg-red-100"
                }`}
              >
                <Ban size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* مساحة الرسائل */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-[0_4px_18px_rgba(15,23,42,0.045)]">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-[#f8faf9] px-3 py-4 sm:px-5">
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
                <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600">
                  <MessageCircle size={36} strokeWidth={1.7} />
                </div>

                <h2 className="text-base font-black text-slate-800">
                  ابدأ محادثتك الآن
                </h2>

                <p className="mt-2 max-w-xs text-sm leading-7 text-slate-500">
                  أرسل رسالتك الأولى وتواصل مع الطرف الآخر بكل سهولة.
                </p>
              </div>
            ) : (
              <div className="my-auto space-y-4">
                {messages.map((message, index) => {
                  const isMine = message.sender_id === userId;
                  const previousMessage = messages[index - 1];

                  const showDate =
                    !previousMessage ||
                    new Date(message.created_at).toDateString() !==
                      new Date(previousMessage.created_at).toDateString();

                  return (
                    <div key={message.id}>
                      {showDate && (
                        <div className="my-5 flex items-center justify-center">
                          <span className="rounded-full border border-slate-100 bg-white px-4 py-1.5 text-[10px] font-bold text-slate-400 shadow-sm">
                            {new Date(message.created_at).toLocaleDateString(
                              "ar-SY",
                              {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              }
                            )}
                          </span>
                        </div>
                      )}

                      <div
                        className={`flex ${
                          isMine ? "justify-start" : "justify-end"
                        }`}
                      >
                        <div
                          className={`flex max-w-[88%] flex-col sm:max-w-[75%] ${
                            isMine ? "items-start" : "items-end"
                          }`}
                        >
                          <div
                            className={`rounded-2xl px-4 py-3 shadow-sm sm:px-5 ${
                              isMine
                                ? "rounded-tr-md bg-gradient-to-br from-emerald-600 to-emerald-700 text-white"
                                : "rounded-tl-md border border-slate-100 bg-white text-slate-800"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words text-[14px] leading-7 sm:text-[15px]">
                              {message.body
                                .split(
                                  /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s]+)/g
                                )
                                .map((part, partIndex) => {
                                  const markdownMatch = part.match(
                                    /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/
                                  );

                                  const plainMatch = part.match(
                                    /^https?:\/\/[^\s]+$/
                                  );

                                  const rawUrl =
                                    markdownMatch?.[2] || plainMatch?.[0];

                                  if (!rawUrl) {
                                    return (
                                      <span key={partIndex}>{part}</span>
                                    );
                                  }

                                  return (
                                    <a
                                      key={partIndex}
                                      href={rawUrl}
                                      onClick={(event) => {
                                        try {
                                          const url = new URL(rawUrl);

                                          if (
                                            url.hostname === "nemer92.github.io"
                                          ) {
                                            event.preventDefault();
                                            navigate(
                                              url.pathname.replace(
                                                "/sooq-sy",
                                                ""
                                              ) + url.search
                                            );
                                          }
                                        } catch {
                                          // تجاهل الرابط غير الصالح
                                        }
                                      }}
                                      className="break-all font-bold underline underline-offset-4"
                                    >
                                      {markdownMatch?.[1] || rawUrl}
                                    </a>
                                  );
                                })}
                            </p>
                          </div>

                          <span
                            className={`mt-1.5 flex items-center gap-1 px-1 text-[10px] ${
                              isMine ? "text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            {isMine && (
                              <span
                                className={`text-[13px] font-bold leading-none ${
                                  message.is_read
                                    ? "text-sky-500"
                                    : "text-slate-400"
                                }`}
                                title={
                                  message.is_read
                                    ? "مقروءة"
                                    : message.delivered_at
                                      ? "تم التسليم"
                                      : "تم الإرسال"
                                }
                              >
                                {message.is_read
                                  ? "✓✓"
                                  : message.delivered_at
                                    ? "✓✓"
                                    : "✓"}
                              </span>
                            )}

                            <Clock3 size={10} />
                            {formatMessageDate(message.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {otherTyping && (
              <div className="sooq-typing-bubble mt-3 flex justify-end" role="status" aria-label="جاري الكتابة">
                <div className="rounded-2xl rounded-tl-md border border-slate-100 bg-white px-4 py-3.5 text-slate-500 shadow-sm">
                  <span className="sooq-typing-dots" aria-hidden="true">
                    <span className="sooq-typing-dot" />
                    <span className="sooq-typing-dot" />
                    <span className="sooq-typing-dot" />
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* حالة الحظر */}
          {blockedByMe || blockedMe ? (
            <div className="shrink-0 border-t border-red-100 bg-red-50/90 p-4 sm:p-5">
              <div className="flex items-center justify-center gap-3 text-center">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <Ban size={20} />
                </div>

                <p className="text-sm font-bold leading-6 text-red-700">
                  {blockedMe
                    ? "قام هذا المستخدم بحظرك، لذلك لا يمكنك إرسال رسائل إليه."
                    : "لقد حظرت هذا المستخدم، ولن تتمكنوا من تبادل الرسائل."}
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={sendMessage}
              className="relative z-10 mt-auto shrink-0 border-t border-slate-100 bg-white p-3 pb-3 sm:p-4"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-emerald-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-50">
                <textarea
                  value={messageText}
                  onChange={(e) => {
                    setMessageText(e.target.value);
                    handleTypingInput(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();

                      if (messageText.trim() && !sending) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder="اكتب رسالتك هنا..."
                  rows={1}
                  maxLength={5000}
                  className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none bg-transparent px-3 py-3 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400"
                />

                <button
                  type="submit"
                  disabled={sending || !messageText.trim()}
                  className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send size={17} />
                  <span className="hidden sm:inline">
                    {sending ? "إرسال..." : "إرسال"}
                  </span>
                </button>
              </div>

              <p className="mt-2 px-2 text-[10px] text-slate-400">
                اضغط Enter للإرسال، أو Shift + Enter لإضافة سطر جديد
              </p>
            </form>
          )}
        </div>
      </section>

      {/* نافذة الإبلاغ */}
      {showReport && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !reporting) {
              setShowReport(false);
            }
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/50 bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <ShieldAlert size={23} />
                </div>

                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    الإبلاغ عن المستخدم
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    ساعدنا في الحفاظ على أمان المجتمع
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReport(false)}
                disabled={reporting}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitReport}>
              <label className="mb-2 block text-sm font-bold text-slate-700">
                سبب الإبلاغ
              </label>

              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                required
                className="mb-5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-50"
              >
                <option value="">اختر سبب الإبلاغ</option>
                <option value="رسائل مزعجة أو متكررة">
                  رسائل مزعجة أو متكررة
                </option>
                <option value="إساءة أو ألفاظ غير لائقة">
                  إساءة أو ألفاظ غير لائقة
                </option>
                <option value="احتيال أو محاولة نصب">
                  احتيال أو محاولة نصب
                </option>
                <option value="تهديد أو ابتزاز">تهديد أو ابتزاز</option>
                <option value="محتوى غير مناسب">محتوى غير مناسب</option>
                <option value="سبب آخر">سبب آخر</option>
              </select>

              <label className="mb-2 block text-sm font-bold text-slate-700">
                تفاصيل إضافية
                <span className="mr-1 text-xs font-normal text-slate-400">
                  (اختياري)
                </span>
              </label>

              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="اشرح لنا المشكلة إن أردت..."
                className="mb-5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-7 text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-50"
              />

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!reportReason || reporting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {reporting ? "جارٍ إرسال البلاغ..." : "إرسال البلاغ"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowReport(false)}
                  disabled={reporting}
                  className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
    </div>
  );
}
