using Microsoft.EntityFrameworkCore;
using Npgsql;
using WhatsappCrm.Api.Data;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Models;

namespace WhatsappCrm.Api.Services;

/// <summary>
/// Regra de negócio das mensagens. Todo caminho que grava algo passa por aqui
/// e, depois de salvar, avisa o tempo real. Assim o banco é sempre a fonte da verdade:
/// só é transmitido o que já foi persistido.
/// </summary>
public class MessageService
{
    private readonly AppDbContext _db;
    private readonly RealtimeNotifier _realtime;

    public MessageService(AppDbContext db, RealtimeNotifier realtime)
    {
        _db = db;
        _realtime = realtime;
    }

    /// <summary>Mensagem do cliente chegando pelo "WhatsApp".</summary>
    public async Task<MessageDto> ReceiveAsync(IncomingMessageRequest request, CancellationToken ct = default)
    {
        Message message;
        try
        {
            message = await SaveInboundAsync(request, ct);
        }
        catch (DbUpdateException ex) when (IsDuplicatePhone(ex))
        {
            // Duas "primeiras mensagens" do mesmo telefone ao mesmo tempo: a outra requisição criou
            // o contato antes e o índice único barrou esta. Na segunda vez o contato já é encontrado.
            _db.ChangeTracker.Clear();
            message = await SaveInboundAsync(request, ct);
        }

        var dto = MessageDto.From(message);
        var contact = message.Contact;
        await _realtime.MessageCreatedAsync(contact.Phone, dto, ContactSummaryDto.From(contact, message.Text));
        return dto;
    }

    private async Task<Message> SaveInboundAsync(IncomingMessageRequest request, CancellationToken ct)
    {
        var phone = NormalizePhone(request.Phone);
        var now = DateTime.UtcNow;

        var contact = await _db.Contacts.FirstOrDefaultAsync(c => c.Phone == phone, ct);
        if (contact is null)
        {
            contact = new Contact { Phone = phone, CreatedAt = now };
            _db.Contacts.Add(contact);
        }

        // O nome mais recente informado no simulador prevalece.
        contact.Name = request.Name.Trim();
        contact.LastMessageAt = now;

        // Conversa fechada que recebe mensagem nova volta para a fila como "Novo".
        if (contact.Status == ContactStatus.Closed)
            contact.Status = ContactStatus.New;

        var message = new Message
        {
            Contact = contact,
            Direction = MessageDirection.Inbound,
            Text = request.Text.Trim(),
            CreatedAt = now
        };
        _db.Messages.Add(message);
        await _db.SaveChangesAsync(ct);
        return message;
    }

    private static bool IsDuplicatePhone(DbUpdateException ex) =>
        ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: "ix_contacts_phone"
        };

    /// <summary>Resposta do atendente pelo CRM. Retorna null se o contato não existe.</summary>
    public async Task<MessageDto?> SendReplyAsync(int contactId, string text, CancellationToken ct = default)
    {
        var contact = await _db.Contacts.FindAsync([contactId], ct);
        if (contact is null) return null;

        var now = DateTime.UtcNow;
        contact.LastMessageAt = now;

        // Quem respondeu assumiu o atendimento.
        if (contact.Status == ContactStatus.New)
            contact.Status = ContactStatus.InProgress;

        var message = new Message
        {
            ContactId = contact.Id,
            Direction = MessageDirection.Outbound,
            Text = text.Trim(),
            CreatedAt = now
        };
        _db.Messages.Add(message);
        await _db.SaveChangesAsync(ct);

        // Numa integração real, aqui chamaríamos a API do WhatsApp para entregar a mensagem.
        var dto = MessageDto.From(message);
        await _realtime.MessageCreatedAsync(contact.Phone, dto, ContactSummaryDto.From(contact, message.Text));
        return dto;
    }

    /// <summary>Muda o status manualmente pelo CRM. Retorna null se o contato não existe.</summary>
    public async Task<ContactSummaryDto?> UpdateStatusAsync(int contactId, ContactStatus status, CancellationToken ct = default)
    {
        var contact = await _db.Contacts.FindAsync([contactId], ct);
        if (contact is null) return null;

        contact.Status = status;
        await _db.SaveChangesAsync(ct);

        var lastMessage = await _db.Messages
            .Where(m => m.ContactId == contactId)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => m.Text)
            .FirstOrDefaultAsync(ct);

        var dto = ContactSummaryDto.From(contact, lastMessage);
        await _realtime.ContactUpdatedAsync(dto);
        return dto;
    }

    /// <summary>Mantém só os dígitos: "(19) 99999-0000" e "19999990000" viram o mesmo contato.</summary>
    public static string NormalizePhone(string phone) =>
        new(phone.Where(char.IsDigit).ToArray());
}
