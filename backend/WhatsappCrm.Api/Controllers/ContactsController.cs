using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WhatsappCrm.Api.Data;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Services;

namespace WhatsappCrm.Api.Controllers;

/// <summary>Endpoints usados pela tela do CRM.</summary>
[ApiController]
[Route("api/contacts")]
public class ContactsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly MessageService _messages;

    public ContactsController(AppDbContext db, MessageService messages)
    {
        _db = db;
        _messages = messages;
    }

    [HttpGet]
    public async Task<IEnumerable<ContactSummaryDto>> List(CancellationToken ct) =>
        await _db.Contacts
            .AsNoTracking()
            .OrderByDescending(c => c.LastMessageAt)
            .Select(c => new ContactSummaryDto(
                c.Id, c.Name, c.Phone, c.Status, c.LastMessageAt,
                c.Messages.OrderByDescending(m => m.CreatedAt).Select(m => m.Text).FirstOrDefault()))
            .ToListAsync(ct);

    [HttpGet("{id:int}/messages")]
    public async Task<ActionResult<IEnumerable<MessageDto>>> Messages(int id, CancellationToken ct)
    {
        if (!await _db.Contacts.AnyAsync(c => c.Id == id, ct))
            return NotFound();

        var messages = await _db.Messages
            .AsNoTracking()
            .Where(m => m.ContactId == id)
            .OrderBy(m => m.CreatedAt).ThenBy(m => m.Id)
            .Select(m => new MessageDto(m.Id, m.ContactId, m.Direction, m.Text, m.CreatedAt))
            .ToListAsync(ct);

        return messages;
    }

    /// <summary>Atendente responde pelo CRM; a resposta aparece no simulador.</summary>
    [HttpPost("{id:int}/messages")]
    public async Task<ActionResult<MessageDto>> Reply(int id, SendReplyRequest request, CancellationToken ct)
    {
        var message = await _messages.SendReplyAsync(id, request.Text, ct);
        return message is null ? NotFound() : Created($"/api/contacts/{id}/messages", message);
    }

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<ContactSummaryDto>> UpdateStatus(int id, UpdateStatusRequest request, CancellationToken ct)
    {
        var contact = await _messages.UpdateStatusAsync(id, request.Status!.Value, ct);
        return contact is null ? NotFound() : contact;
    }
}
