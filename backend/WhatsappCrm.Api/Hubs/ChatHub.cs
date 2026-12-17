using Microsoft.AspNetCore.SignalR;
using WhatsappCrm.Api.Services;

namespace WhatsappCrm.Api.Hubs;

/// <summary>
/// Canal de tempo real. O hub só organiza quem escuta o quê (grupos);
/// quem envia os eventos é o <see cref="RealtimeNotifier"/>, depois de salvar no banco.
/// </summary>
public class ChatHub : Hub
{
    public const string CrmGroup = "crm";

    public static string ConversationGroup(string phone) => $"phone:{MessageService.NormalizePhone(phone)}";

    /// <summary>Tela do CRM: recebe todas as mensagens e mudanças de contato.</summary>
    public Task JoinCrm() => Groups.AddToGroupAsync(Context.ConnectionId, CrmGroup);

    /// <summary>Simulador: recebe só as mensagens do próprio telefone.</summary>
    public Task JoinConversation(string phone) =>
        Groups.AddToGroupAsync(Context.ConnectionId, ConversationGroup(phone));
}
