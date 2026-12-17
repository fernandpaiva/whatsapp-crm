using System.ComponentModel.DataAnnotations;
using WhatsappCrm.Api.Models;

namespace WhatsappCrm.Api.DTOs;

public record ContactSummaryDto(
    int Id,
    string Name,
    string Phone,
    ContactStatus Status,
    DateTime LastMessageAt,
    string? LastMessage)
{
    public static ContactSummaryDto From(Contact c, string? lastMessage) =>
        new(c.Id, c.Name, c.Phone, c.Status, c.LastMessageAt, lastMessage);
}

public record MessageDto(
    long Id,
    int ContactId,
    MessageDirection Direction,
    string Text,
    DateTime CreatedAt)
{
    public static MessageDto From(Message m) =>
        new(m.Id, m.ContactId, m.Direction, m.Text, m.CreatedAt);
}

public record SendReplyRequest([Required, StringLength(4096, MinimumLength = 1)] string Text);

public record UpdateStatusRequest([Required] ContactStatus? Status);
