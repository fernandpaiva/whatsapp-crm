using Microsoft.AspNetCore.SignalR;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Hubs;

namespace WhatsappCrm.Api.Services;

/// <summary>Publica eventos no SignalR. Nomes de evento centralizados aqui e espelhados no front.</summary>
public class RealtimeNotifier
{
    public const string MessageCreated = "messageCreated";
    public const string ContactUpdated = "contactUpdated";

    private readonly IHubContext<ChatHub> _hub;

    public RealtimeNotifier(IHubContext<ChatHub> hub) => _hub = hub;

    public Task MessageCreatedAsync(string phone, MessageDto message, ContactSummaryDto contact) =>
        Task.WhenAll(
            // CRM recebe a mensagem e o contato atualizado (para reordenar a lista)
            _hub.Clients.Group(ChatHub.CrmGroup).SendAsync(MessageCreated, message, contact),
            // o simulador daquele telefone recebe só a mensagem
            _hub.Clients.Group(ChatHub.ConversationGroup(phone)).SendAsync(MessageCreated, message, contact));

    public Task ContactUpdatedAsync(ContactSummaryDto contact) =>
        _hub.Clients.Group(ChatHub.CrmGroup).SendAsync(ContactUpdated, contact);
}
